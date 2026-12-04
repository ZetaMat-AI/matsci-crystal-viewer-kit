import React, { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { useResizeObserver } from 'use-resize-observer';
import Scene from './scene/Scene';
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
  useDismissiblePanel,
  useSceneCameraSync,
  useScenePanels,
  useSceneSharedEffects
} from './sceneComponentShared';
import { getSceneSize, hasRenderableSceneData } from './sceneComponentUtils';
import { SceneToolbar } from './SceneToolbar';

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
  imageRequest?: any;
  imageType?: ExportType;
  imageData?: string;
  imageDataTimestamp?: any;
  imageFilename?: string;
  fileOptions?: string[];
  fileType?: string;
  fileTimestamp?: any;
  onObjectClicked?: (value: any) => any;
  inletSize?: number;
  inletPadding?: number;
  sceneSize?: number | string;
  axisView?: string;
  animation?: string;
  currentCameraState?: CameraState;
  customCameraState?: CameraState;
  showControls?: boolean;
  showExpandButton?: boolean;
  showImageButton?: boolean;
  showExportButton?: boolean;
  showPositionButton?: boolean;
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
  imageRequest = {},
  fileOptions,
  onObjectClicked,
  inletSize,
  inletPadding,
  sceneSize,
  axisView,
  animation,
  customCameraState,
  showControls = true,
  showExpandButton = true,
  showImageButton = true,
  showExportButton = true,
  showPositionButton = true,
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

  useSceneSharedEffects({
    scene,
    mountNodeDebugRef,
    debug,
    data,
    settings,
    toggleVisibility,
    highlights,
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
          />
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
