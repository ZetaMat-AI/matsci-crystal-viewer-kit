import React, { useState } from 'react';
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
}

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
  showPositionButton = true
}: SceneToolbarProps) {
  const [exportingImage, setExportingImage] = useState(false);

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
  return (
    <ButtonBar>
      {showExpandButton && (
        <Tooltip
          place="left"
          trigger={
            <button
              className="ms-button"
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
      )}
      {hasSettingsPanel && (
        <Tooltip
          place="left"
          trigger={
            <button
              data-tooltip-id={`settings-${tooltipId}`}
              className="ms-button"
              ref={settingsTriggerRef}
              onClick={onToggleSettingsPanel}
            >
              {icons.settings}
            </button>
          }
        >
          {showSettingsPanel ? texts.hideSettings : texts.showSettings}
        </Tooltip>
      )}
      {showPositionButton && (
        <Tooltip
          place="left"
          trigger={
            <button className="ms-button" onClick={onResetCamera}>
              {icons.resetCamera}
            </button>
          }
        >
          {texts.returnToOriginalPosition}
        </Tooltip>
      )}
      {showImageButton && (
        <Tooltip
          place="left"
          trigger={
            <div onClick={() => hideTooltip()}>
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
      )}
      {showExportButton && Boolean(fileOptions?.length) && (
        <Tooltip
          place="left"
          trigger={
            <div data-tooltip-id={`export-${tooltipId}`} onClick={() => hideTooltip()}>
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
      )}
    </ButtonBar>
  );
}
