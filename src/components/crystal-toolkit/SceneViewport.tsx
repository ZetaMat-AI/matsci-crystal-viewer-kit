import React, { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { useResizeObserver } from 'use-resize-observer';
import Scene, { type SceneContextMenuEvent } from './scene/Scene';
import {
  AnimationStyle,
  DEBUG_STYLE,
  ExportType,
  MOUNT_DEBUG_NODE_CLASS,
  MOUNT_NODE_CLASS,
  MOUNT_NODE_STYLE
} from './scene/constants';
import type { CameraState } from './CameraContextProvider/camera-reducer';
import type { SceneHighlightsProp } from './scene/highlight-controller';
import type {
  SceneMeasurementMode,
  SceneMeasurementProp,
  SceneMeasurementSnapshot
} from './scene/measurement-controller';
import { Enlargeable } from '../data-display/Enlargeable';
import { ModalCloseButton } from '../data-display/Modal/ModalCloseButton/ModalCloseButton';
import { RangeSlider } from '../data-entry/RangeSlider';
import {
  DEFAULT_CRYSTAL_TOOLKIT_SCENE_TEXTS,
  type CrystalToolkitSceneTexts
} from './sceneControlTexts';
import {
  mergeSceneIcons,
  type CrystalToolkitSceneIcons
} from '../icons/SceneIcons';
import { mergeTexts } from '../../utils/text';
import type { SceneExportFileNames, SceneExportStatusEvent } from './sceneExport';
import {
  createSceneLifecycle,
  type SceneMeasurementAction,
  useDismissiblePanel,
  useSceneCameraSync,
  useScenePanels,
  useSceneSharedEffects
} from './sceneComponentShared';
import { getSceneSize, hasRenderableSceneData } from './sceneComponentUtils';
import { SceneToolbar, type SceneToolbarAction } from './SceneToolbar';

export interface SceneViewportCommonProps {
  id?: string;
  setProps?: (value: any) => any;
  children?: ReactNode;
  bottomPanel?: ReactNode;
  className?: string;
  debug?: boolean;
  data: any;
  settings?: any;
  toggleVisibility?: any;
  highlights?: SceneHighlightsProp;
  /** Controlled interactive bond-length / bond-angle / dihedral measurement configuration. */
  measurement?: SceneMeasurementProp;
  /** Imperative action payload (`clear` or `remove`) for controlled measurement UIs. */
  measurementAction?: SceneMeasurementAction;
  /** Callback fired whenever draft atom picks or recorded measurements change. */
  onMeasurementChange?: (snapshot: SceneMeasurementSnapshot) => void;
  /** Show the built-in ruler button in the toolbar to toggle measurement mode. @default false */
  showMeasurementButton?: boolean;
  /**
   * Show the built-in floating measurement HUD bar while measurement mode is active.
   * Defaults to `true` when `showMeasurementButton` is enabled and `false` otherwise.
   */
  showMeasurementPanel?: boolean;
  imageRequest?: any;
  imageType?: ExportType;
  imageData?: string;
  imageDataTimestamp?: any;
  imageFilename?: string;
  fileOptions?: string[];
  fileType?: string;
  fileTimestamp?: any;
  onObjectClicked?: (value: any) => any;
  /**
   * Fired on a non-drag right-click on the 3D canvas (distinguished from right-drag panning).
   * `event.object` is the hit clickable Scene JSON object, or `null` when right-clicking empty space.
   */
  onObjectContextMenu?: (event: SceneContextMenuEvent) => void;
  inletSize?: number;
  inletPadding?: number;
  sceneSize?: number | string;
  axisView?: string;
  animation?: string;
  currentCameraState?: CameraState;
  customCameraState?: CameraState;
  /** Increment or change this value to re-frame the camera to the current structure without recreating the WebGL context. */
  cameraResetTrigger?: number | string;
  /**
   * Reconcile incoming `data` updates in-place against the live Three.js scene graph
   * (updating atom positions, instanced bond matrices, and line buffers without rebuilding
   * unchanged meshes or forcing layout reflows), with automatic fallback to a full rebuild.
   * @default false
   */
  incrementalUpdate?: boolean;
  /**
   * Preserve the current camera position, orientation, and zoom when `data` updates
   * instead of re-framing via `setupCamera`. Initial mount and `cameraResetTrigger` still
   * frame the structure normally.
   * @default false
   */
  preserveCamera?: boolean;
  showControls?: boolean;
  showExpandButton?: boolean;
  showImageButton?: boolean;
  showExportButton?: boolean;
  showPositionButton?: boolean;
  /** Custom display order for visible toolbar actions. */
  toolbarOrder?: readonly SceneToolbarAction[];
  /**
   * Maximum number of action buttons shown directly in the vertical toolbar.
   * Extra actions collapse into a `...` button that reveals a side flyout on hover.
   */
  toolbarMaxVisible?: number;
  texts?: Partial<CrystalToolkitSceneTexts>;
  icons?: Partial<CrystalToolkitSceneIcons>;
  exportFilePrefix?: string;
  exportFileNames?: SceneExportFileNames;
  autoDownloadPng?: boolean;
  onExportStatusChange?: (event: SceneExportStatusEvent) => void;
}

export interface SceneViewportRuntimeOptions {
  removeListeners: boolean;
  animateOnMount: boolean;
  recreateOnDataChange: boolean;
  bypassRenderingOnData: boolean;
}

export const SceneViewport: React.FC<
  SceneViewportCommonProps & { runtime: SceneViewportRuntimeOptions }
> = ({
  id,
  setProps: setPropsProp,
  children,
  bottomPanel: bottomPanelProp,
  className,
  debug,
  data,
  settings,
  toggleVisibility,
  highlights,
  measurement: measurementProp,
  measurementAction,
  onMeasurementChange,
  showMeasurementButton = false,
  showMeasurementPanel,
  imageRequest = {},
  fileOptions,
  onObjectClicked,
  onObjectContextMenu,
  inletSize,
  inletPadding,
  sceneSize,
  axisView,
  animation,
  customCameraState,
  cameraResetTrigger,
  incrementalUpdate = false,
  preserveCamera = false,
  showControls = true,
  showExpandButton = true,
  showImageButton = true,
  showExportButton = true,
  showPositionButton = true,
  toolbarOrder,
  toolbarMaxVisible,
  texts: textsProp,
  icons: iconsProp,
  exportFilePrefix,
  exportFileNames,
  autoDownloadPng,
  onExportStatusChange,
  runtime
}) => {
  const setProps = setPropsProp ?? (() => null);
  const resolvedDownloadPng = autoDownloadPng ?? setPropsProp === undefined;
  const texts = mergeTexts(DEFAULT_CRYSTAL_TOOLKIT_SCENE_TEXTS, textsProp);
  const icons = mergeSceneIcons(iconsProp);
  const mountNodeRef = useRef<HTMLDivElement>(null);
  const mountNodeDebugRef = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);

  const onObjectClickedRef = useRef(onObjectClicked);
  onObjectClickedRef.current = onObjectClicked;
  const onObjectContextMenuRef = useRef(onObjectContextMenu);
  onObjectContextMenuRef.current = onObjectContextMenu;
  const hasContextMenuHandler = Boolean(onObjectContextMenu);
  const onMeasurementChangeRef = useRef(onMeasurementChange);
  onMeasurementChangeRef.current = onMeasurementChange;
  const onExportStatusChangeRef = useRef(onExportStatusChange);
  onExportStatusChangeRef.current = onExportStatusChange;
  const emitExportStatus = (event: SceneExportStatusEvent) =>
    onExportStatusChangeRef.current?.(event);
  const exportConfigRef = useRef({
    setProps,
    exportFilePrefix,
    exportFileNames,
    downloadPng: resolvedDownloadPng,
    onExportStatusChange: emitExportStatus
  });
  exportConfigRef.current = {
    setProps,
    exportFilePrefix,
    exportFileNames,
    downloadPng: resolvedDownloadPng,
    onExportStatusChange: emitExportStatus
  };

  useResizeObserver<HTMLDivElement>({
    ref: mountNodeRef as React.RefObject<HTMLDivElement>,
    onResize: () => {
      scene.current?.scheduleRendererResize();
    }
  });

  const [expanded, setExpanded] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [internalMeasurementEnabled, setInternalMeasurementEnabled] = useState(false);
  const [internalMeasurementMode, setInternalMeasurementMode] =
    useState<SceneMeasurementMode>('distance');
  const [internalMeasurementKeepMultiple, setInternalMeasurementKeepMultiple] = useState(false);
  const [measurementSnapshot, setMeasurementSnapshot] = useState<SceneMeasurementSnapshot>({
    enabled: false,
    mode: 'distance',
    draftAtoms: [],
    measurements: []
  });

  const isMeasurementControlled = measurementProp !== undefined;
  const resolvedMeasurement = useMemo<SceneMeasurementProp | undefined>(() => {
    if (isMeasurementControlled) {
      return measurementProp;
    }
    if (!showMeasurementButton) {
      return undefined;
    }
    return {
      enabled: internalMeasurementEnabled,
      mode: internalMeasurementMode,
      keepMultiple: internalMeasurementKeepMultiple
    };
  }, [
    internalMeasurementEnabled,
    internalMeasurementKeepMultiple,
    internalMeasurementMode,
    isMeasurementControlled,
    measurementProp,
    showMeasurementButton
  ]);

  const isMeasurementActive =
    resolvedMeasurement === true ||
    (typeof resolvedMeasurement === 'object' &&
      resolvedMeasurement !== null &&
      resolvedMeasurement.enabled !== false);
  const resolvedMeasurementMode: SceneMeasurementMode =
    typeof resolvedMeasurement === 'object' && resolvedMeasurement !== null && resolvedMeasurement.mode
      ? resolvedMeasurement.mode
      : internalMeasurementMode;
  const shouldRenderMeasurementPanel =
    (showMeasurementPanel ?? showMeasurementButton) && isMeasurementActive;

  const handleMeasurementSnapshot = useCallback((snapshot: SceneMeasurementSnapshot) => {
    setMeasurementSnapshot(snapshot);
    onMeasurementChangeRef.current?.(snapshot);
  }, []);

  const handleToggleMeasurement = useCallback(() => {
    if (isMeasurementControlled) {
      return;
    }
    setInternalMeasurementEnabled((prev) => !prev);
  }, [isMeasurementControlled]);
  const { settingsPanel, bottomPanel: childBottomPanel, hasSettingsPanel } =
    useScenePanels(children);
  const bottomPanel = bottomPanelProp ?? childBottomPanel;
  const hasBottomPanel = Boolean(bottomPanel);
  const { panelRef: settingsPanelRef, triggerRef: settingsTriggerRef } = useDismissiblePanel(
    showSettingsPanel,
    () => setShowSettingsPanel(false)
  );
  const { flushQueuedCameraUpdate, queueCameraUpdate, resetCamera } = useSceneCameraSync({
    scene,
    setProps,
    customCameraState
  });
  const tooltipId = useId().replace(/[:]/g, '-');

  const lifecycleKey = runtime.recreateOnDataChange ? data : null;
  useEffect(() => {
    if (runtime.recreateOnDataChange && !hasRenderableSceneData(data)) {
      return;
    }
    const mountNode = mountNodeRef.current;
    if (!mountNode) {
      return;
    }

    const { scene: sceneInstance, subscription } = createSceneLifecycle({
      id,
      data,
      mountNode,
      settings,
      inletSize,
      inletPadding,
      exportFilePrefix,
      exportFileNames,
      mountNodeDebug: mountNodeDebugRef.current ?? undefined,
      onObjectClicked: (objects) => onObjectClickedRef.current?.(objects),
      onObjectContextMenu: hasContextMenuHandler
        ? (event) => onObjectContextMenuRef.current?.(event)
        : undefined,
      onCameraChange: queueCameraUpdate,
      onCameraChangeEnd: flushQueuedCameraUpdate,
      setProps,
      getExportConfig: () => exportConfigRef.current,
      removeListeners: runtime.removeListeners,
      animateOnMount: runtime.animateOnMount && (data !== undefined && data !== null)
    });
    scene.current = sceneInstance;

    return () => {
      subscription.unsubscribe();
      sceneInstance.onDestroy();
      scene.current = null;
    };
  }, [lifecycleKey]);

  useEffect(() => {
    scene.current?.setContextMenuCallback?.(
      hasContextMenuHandler ? (event) => onObjectContextMenuRef.current?.(event) : undefined
    );
  }, [hasContextMenuHandler, lifecycleKey]);

  useSceneSharedEffects({
    scene,
    mountNodeDebugRef,
    debug,
    data,
    settings,
    toggleVisibility,
    highlights,
    measurement: resolvedMeasurement,
    measurementAction,
    onMeasurementChange: handleMeasurementSnapshot,
    inletSize,
    inletPadding,
    axisView,
    sceneSize,
    imageRequest,
    exportFilePrefix,
    exportFileNames,
    downloadPng: resolvedDownloadPng,
    onExportStatusChange: emitExportStatus,
    setProps,
    animation,
    cameraResetTrigger,
    incrementalUpdate,
    preserveCamera,
    bypassRenderingOnData: runtime.bypassRenderingOnData
  });

  useEffect(() => {
    if (!scene.current) {
      return;
    }

    const syncSceneSize = () => {
      const mountNode = mountNodeRef.current;
      if (!scene.current || !mountNode) {
        return;
      }
      scene.current.attachToMountNode?.(mountNode);
      scene.current.renderScene();
    };

    syncSceneSize();
    const frameId = requestAnimationFrame(syncSceneSize);
    return () => cancelAnimationFrame(frameId);
  }, [expanded]);

  const size = getSceneSize(sceneSize);

  return (
    <Enlargeable
      id={id}
      className={clsx('mcv-root', className)}
      hideButton
      expanded={expanded}
      setExpanded={setExpanded}
    >
      <div className="ms-scene" data-slot="viewer-shell">
        {showControls && (
          <SceneToolbar
            expanded={expanded}
            onToggleExpanded={() => setExpanded((prev) => !prev)}
            hasSettingsPanel={hasSettingsPanel}
            showSettingsPanel={showSettingsPanel}
            onToggleSettingsPanel={() => setShowSettingsPanel((prev) => !prev)}
            settingsTriggerRef={settingsTriggerRef}
            onResetCamera={resetCamera}
            sceneRef={scene}
            setProps={setProps}
            tooltipId={tooltipId}
            texts={texts}
            icons={icons}
            fileOptions={fileOptions}
            exportFilePrefix={exportFilePrefix}
            exportFileNames={exportFileNames}
            downloadPng={resolvedDownloadPng}
            onExportStatusChange={emitExportStatus}
            showExpandButton={showExpandButton}
            showImageButton={showImageButton}
            showExportButton={showExportButton}
            showPositionButton={showPositionButton}
            showMeasurementButton={showMeasurementButton && !isMeasurementControlled}
            measurementActive={isMeasurementActive}
            onToggleMeasurement={handleToggleMeasurement}
            toolbarOrder={toolbarOrder}
            toolbarMaxVisible={toolbarMaxVisible}
          />
        )}
        {shouldRenderMeasurementPanel && (
          <div className="ms-scene-measurement-bar" data-slot="measurement-panel">
            <div className="ms-scene-measurement-header">
              {!isMeasurementControlled ? (
                <div className="ms-scene-measurement-modes" role="group">
                  {(
                    [
                      ['distance', texts.measureDistance],
                      ['angle', texts.measureAngle],
                      ['dihedral', texts.measureDihedral]
                    ] as const
                  ).map(([modeKey, modeLabel]) => (
                    <button
                      key={modeKey}
                      type="button"
                      className={clsx('ms-scene-measurement-mode-btn', {
                        'ms-is-active': resolvedMeasurementMode === modeKey
                      })}
                      onClick={() => setInternalMeasurementMode(modeKey)}
                    >
                      {modeLabel}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="ms-scene-measurement-title">
                  {resolvedMeasurementMode === 'distance'
                    ? texts.measureDistance
                    : resolvedMeasurementMode === 'angle'
                      ? texts.measureAngle
                      : texts.measureDihedral}
                </span>
              )}
              <div className="ms-scene-measurement-header-actions">
                {(measurementSnapshot.measurements.length > 0 ||
                  measurementSnapshot.draftAtoms.length > 0) && (
                  <button
                    type="button"
                    className="ms-scene-measurement-clear"
                    onClick={() => scene.current?.clearMeasurements()}
                  >
                    {texts.measureClear}
                  </button>
                )}
                {!isMeasurementControlled && (
                  <button
                    type="button"
                    className="ms-scene-measurement-close"
                    data-measurement-control="close"
                    aria-label={texts.exitMeasure}
                    title={texts.exitMeasure}
                    onClick={() => setInternalMeasurementEnabled(false)}
                  >
                    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                      <path
                        d="M3 3l6 6M9 3l-6 6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
              </div>
            </div>
            <div className="ms-scene-measurement-meta">
              <div className="ms-scene-measurement-hint">
                {measurementSnapshot.draftAtoms.length > 0
                  ? measurementSnapshot.draftAtoms.map((atom) => atom.label).join(' → ')
                  : resolvedMeasurementMode === 'distance'
                    ? texts.measureHintDistance
                    : resolvedMeasurementMode === 'angle'
                      ? texts.measureHintAngle
                      : texts.measureHintDihedral}
              </div>
              {!isMeasurementControlled && (
                <button
                  type="button"
                  data-measurement-control="keep-multiple"
                  className={clsx('ms-scene-measurement-toggle', {
                    'ms-is-active': internalMeasurementKeepMultiple
                  })}
                  aria-pressed={internalMeasurementKeepMultiple}
                  onClick={() => setInternalMeasurementKeepMultiple((prev) => !prev)}
                >
                  {texts.measureKeepMultiple}
                </button>
              )}
            </div>
            {measurementSnapshot.measurements.length > 0 && (
              <ul className="ms-scene-measurement-list">
                {measurementSnapshot.measurements.map((item) => (
                  <li key={item.id} className="ms-scene-measurement-item" data-kind={item.kind}>
                    <span className="ms-scene-measurement-atoms">
                      {item.atoms.map((atom) => atom.label).join(' – ')}
                    </span>
                    <strong className="ms-scene-measurement-value">{item.formattedValue}</strong>
                    <button
                      type="button"
                      className="ms-scene-measurement-remove"
                      aria-label={texts.measureClear}
                      onClick={() => scene.current?.removeMeasurement(item.id)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {hasSettingsPanel && (
          <div
            className={clsx('ms-scene-settings-panel', {
              'ms-is-hidden': !showSettingsPanel
            })}
            data-slot="settings-panel"
            ref={settingsPanelRef}
          >
            <ModalCloseButton className="ms-delete" onClick={() => setShowSettingsPanel(false)} />
            {settingsPanel}
          </div>
        )}
        {hasBottomPanel && (
          <div className="ms-scene-bottom-panel" data-slot="legend-panel">
            {bottomPanel}
          </div>
        )}
        <div className="ms-scene-square-wrapper" data-slot="scene-frame">
          <div className="ms-scene-square" style={{ width: size, height: size }}>
            <div
              style={{ ...MOUNT_NODE_STYLE, width: size, height: size }}
              className={MOUNT_NODE_CLASS}
              ref={mountNodeRef}
            />
          </div>
          {debug && (
            <div style={DEBUG_STYLE} className={MOUNT_DEBUG_NODE_CLASS} ref={mountNodeDebugRef} />
          )}
          {animation === AnimationStyle.SLIDER && (
            <RangeSlider
              domain={[0, 100]}
              onChange={(values) => scene.current?.updateTime(values[0] / 100)}
            />
          )}
        </div>
      </div>
    </Enlargeable>
  );
};
