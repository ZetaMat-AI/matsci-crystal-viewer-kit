import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS,
  type CrystalToolkitSceneIcons
} from '../icons/SceneIcons';
import { ButtonBar } from '../data-display/ButtonBar';
import { Dropdown } from '../navigation/Dropdown';
import { Tooltip } from '../data-display/Tooltip';
import Scene from './scene/Scene';
import { ExportType } from './scene/constants';
import type { CrystalToolkitSceneTexts } from './sceneControlTexts';
import {
  requestSceneExport,
  type SceneExportFileNames,
  type SceneExportStatusEvent
} from './sceneExport';
import { hideTooltip } from './sceneComponentUtils';

type SetProps = (value: any) => any;

export type SceneToolbarAction =
  | 'expand'
  | 'settings'
  | 'measurement'
  | 'resetCamera'
  | 'captureImage'
  | 'exportFile';

export const DEFAULT_SCENE_TOOLBAR_ORDER: readonly SceneToolbarAction[] = [
  'expand',
  'settings',
  'measurement',
  'resetCamera',
  'captureImage',
  'exportFile'
];

export interface SceneToolbarProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  hasSettingsPanel: boolean;
  showSettingsPanel: boolean;
  onToggleSettingsPanel: () => void;
  settingsTriggerRef?: React.Ref<HTMLButtonElement>;
  onResetCamera: () => void;
  sceneRef: React.RefObject<Scene | null>;
  setProps: SetProps;
  tooltipId: string;
  texts: CrystalToolkitSceneTexts;
  icons?: CrystalToolkitSceneIcons;
  fileOptions?: string[];
  exportFilePrefix?: string;
  exportFileNames?: SceneExportFileNames;
  downloadPng?: boolean;
  onExportStatusChange?: (event: SceneExportStatusEvent) => void;
  showExpandButton?: boolean;
  showImageButton?: boolean;
  showExportButton?: boolean;
  showPositionButton?: boolean;
  showMeasurementButton?: boolean;
  measurementActive?: boolean;
  onToggleMeasurement?: () => void;
  /** Custom ordering for visible toolbar actions. Any enabled action omitted from this list is appended in default order. */
  toolbarOrder?: readonly SceneToolbarAction[];
  /**
   * Maximum number of action buttons shown directly in the main toolbar.
   * Remaining actions collapse into a `...` trigger button that reveals them in a side flyout on hover.
   */
  toolbarMaxVisible?: number;
}

const OVERFLOW_CLOSE_DELAY_MS = 140;

export function SceneToolbar({
  expanded,
  onToggleExpanded,
  hasSettingsPanel,
  showSettingsPanel,
  onToggleSettingsPanel,
  settingsTriggerRef,
  onResetCamera,
  sceneRef,
  setProps,
  tooltipId,
  texts,
  icons = DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS,
  fileOptions,
  exportFilePrefix,
  exportFileNames,
  downloadPng,
  onExportStatusChange,
  showExpandButton = true,
  showImageButton = true,
  showExportButton = true,
  showPositionButton = true,
  showMeasurementButton = false,
  measurementActive = false,
  onToggleMeasurement,
  toolbarOrder,
  toolbarMaxVisible
}: SceneToolbarProps) {
  const [exportingImage, setExportingImage] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current != null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => clearCloseTimer, []);

  const openOverflow = () => {
    clearCloseTimer();
    setOverflowOpen(true);
  };

  const scheduleCloseOverflow = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setOverflowOpen(false);
    }, OVERFLOW_CLOSE_DELAY_MS);
  };

  const handleImageExport = (filetype: ExportType) => {
    if (exportingImage || !sceneRef.current) {
      return;
    }
    setExportingImage(true);
    void requestSceneExport(filetype, sceneRef.current, setProps, {
      exportFilePrefix,
      exportFileNames,
      downloadPng,
      onExportStatusChange
    })
      .catch((error) => {
        console.error('Scene export failed:', error);
      })
      .finally(() => {
        setExportingImage(false);
      });
  };

  const orderedActions = useMemo(() => {
    const enabledSet = new Set<SceneToolbarAction>();
    if (showExpandButton) enabledSet.add('expand');
    if (hasSettingsPanel) enabledSet.add('settings');
    if (showMeasurementButton && onToggleMeasurement) enabledSet.add('measurement');
    if (showPositionButton) enabledSet.add('resetCamera');
    if (showImageButton) enabledSet.add('captureImage');
    if (showExportButton && Boolean(fileOptions?.length)) enabledSet.add('exportFile');

    const result: SceneToolbarAction[] = [];
    const seen = new Set<SceneToolbarAction>();
    const appendIfEnabled = (action: SceneToolbarAction) => {
      if (enabledSet.has(action) && !seen.has(action)) {
        seen.add(action);
        result.push(action);
      }
    };

    if (toolbarOrder) {
      for (const action of toolbarOrder) {
        appendIfEnabled(action);
      }
    }
    for (const action of DEFAULT_SCENE_TOOLBAR_ORDER) {
      appendIfEnabled(action);
    }
    return result;
  }, [
    fileOptions?.length,
    hasSettingsPanel,
    onToggleMeasurement,
    showExpandButton,
    showExportButton,
    showImageButton,
    showMeasurementButton,
    showPositionButton,
    toolbarOrder
  ]);

  const resolvedMaxVisible =
    typeof toolbarMaxVisible === 'number' &&
    Number.isFinite(toolbarMaxVisible) &&
    toolbarMaxVisible > 0
      ? Math.floor(toolbarMaxVisible)
      : undefined;

  const hasOverflow =
    resolvedMaxVisible !== undefined && orderedActions.length > resolvedMaxVisible;
  const primaryActions = hasOverflow
    ? orderedActions.slice(0, resolvedMaxVisible)
    : orderedActions;
  const overflowActions = hasOverflow ? orderedActions.slice(resolvedMaxVisible) : [];
  const hasActiveOverflowAction = overflowActions.some(
    (action) =>
      (action === 'measurement' && measurementActive) ||
      (action === 'settings' && showSettingsPanel)
  );

  const renderAction = (action: SceneToolbarAction, tooltipPlace: 'left' | 'top' | 'bottom') => {
    switch (action) {
      case 'expand':
        return (
          <Tooltip
            key="expand"
            place={tooltipPlace}
            trigger={
              <button
                type="button"
                className="ms-button"
                data-toolbar-action="expand"
                onClick={() => {
                  hideTooltip();
                  onToggleExpanded();
                }}
              >
                {expanded ? icons.exitFullScreen : icons.enterFullScreen}
              </button>
            }
          >
            {expanded ? texts.exitFullScreen : texts.enterFullScreen}
          </Tooltip>
        );
      case 'settings':
        return (
          <Tooltip
            key="settings"
            place={tooltipPlace}
            trigger={
              <button
                type="button"
                data-tooltip-id={`settings-${tooltipId}`}
                data-toolbar-action="settings"
                className={clsx('ms-button', { 'ms-is-active': showSettingsPanel })}
                ref={settingsTriggerRef}
                onClick={onToggleSettingsPanel}
              >
                {icons.settings}
              </button>
            }
          >
            {showSettingsPanel ? texts.hideSettings : texts.showSettings}
          </Tooltip>
        );
      case 'measurement':
        return (
          <Tooltip
            key="measurement"
            place={tooltipPlace}
            trigger={
              <button
                type="button"
                data-toolbar-action="measurement"
                className={clsx('ms-button', { 'ms-is-active': measurementActive })}
                aria-pressed={measurementActive}
                onClick={() => {
                  hideTooltip();
                  onToggleMeasurement?.();
                }}
              >
                {icons.measurement}
              </button>
            }
          >
            {measurementActive ? texts.exitMeasure : texts.measure}
          </Tooltip>
        );
      case 'resetCamera':
        return (
          <Tooltip
            key="resetCamera"
            place={tooltipPlace}
            trigger={
              <button
                type="button"
                className="ms-button"
                data-toolbar-action="resetCamera"
                onClick={onResetCamera}
              >
                {icons.resetCamera}
              </button>
            }
          >
            {texts.returnToOriginalPosition}
          </Tooltip>
        );
      case 'captureImage':
        return (
          <Tooltip
            key="captureImage"
            place={tooltipPlace}
            trigger={
              <div data-toolbar-action="captureImage" onClick={() => hideTooltip()}>
                <Dropdown
                  triggerIcon={exportingImage ? icons.exportingImage : icons.captureImage}
                  isArrowless
                  isRight
                >
                  <p
                    key="image-export-png"
                    className="ms-dropdown-item"
                    onClick={() => handleImageExport(ExportType.png)}
                  >
                    {texts.screenshotPng}
                  </p>
                  <p
                    key="image-export-gltf"
                    className="ms-dropdown-item"
                    onClick={() => handleImageExport(ExportType.gltf)}
                  >
                    {texts.modelGltf}
                  </p>
                  <p
                    key="image-export-glb"
                    className="ms-dropdown-item"
                    onClick={() => handleImageExport(ExportType.glb)}
                  >
                    {texts.modelGlb}
                  </p>
                  <p
                    key="image-export-usdz"
                    className="ms-dropdown-item"
                    onClick={() => handleImageExport(ExportType.usdz)}
                  >
                    {texts.augmentedRealityIosOnly}
                  </p>
                </Dropdown>
              </div>
            }
          >
            {texts.downloadVisualizationAs}
          </Tooltip>
        );
      case 'exportFile':
        return (
          <Tooltip
            key="exportFile"
            place={tooltipPlace}
            trigger={
              <div
                data-tooltip-id={`export-${tooltipId}`}
                data-toolbar-action="exportFile"
                onClick={() => hideTooltip()}
              >
                <Dropdown triggerIcon={icons.exportFile} isArrowless isRight>
                  {fileOptions?.map((option, i) => (
                    <p
                      key={`file-export-${i}`}
                      className="ms-dropdown-item"
                      onClick={() => {
                        setProps({ fileType: option, fileTimestamp: Date.now() });
                      }}
                    >
                      {option}
                    </p>
                  ))}
                </Dropdown>
              </div>
            }
          >
            {texts.exportAs}
          </Tooltip>
        );
    }
  };

  if (orderedActions.length === 0) {
    return null;
  }

  return (
    <ButtonBar>
      {primaryActions.map((action) => renderAction(action, 'left'))}
      {hasOverflow && (
        <div
          className="ms-toolbar-overflow"
          data-slot="toolbar-overflow"
          onMouseEnter={openOverflow}
          onMouseLeave={scheduleCloseOverflow}
        >
          <button
            type="button"
            className={clsx('ms-button ms-toolbar-overflow-trigger', {
              'ms-is-open': overflowOpen,
              'ms-has-active': hasActiveOverflowAction
            })}
            data-toolbar-action="more"
            aria-label={texts.moreActions}
            aria-expanded={overflowOpen}
            onClick={() => setOverflowOpen((prev) => !prev)}
          >
            {icons.moreActions}
          </button>
          <div
            className={clsx('ms-toolbar-overflow-panel', { 'ms-is-open': overflowOpen })}
            data-slot="toolbar-overflow-panel"
            role="toolbar"
            aria-label={texts.moreActions}
            aria-hidden={!overflowOpen}
          >
            {overflowActions.map((action) => renderAction(action, 'bottom'))}
          </div>
        </div>
      )}
    </ButtonBar>
  );
}
