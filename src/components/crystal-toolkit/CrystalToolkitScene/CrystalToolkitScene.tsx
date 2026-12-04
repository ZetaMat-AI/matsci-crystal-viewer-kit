import React from 'react';
import {
  SceneViewport,
  type SceneViewportCommonProps,
  type SceneViewportRuntimeOptions
} from '../SceneViewport';

export type { CrystalToolkitSceneTexts } from '../sceneControlTexts';
export type { CrystalToolkitSceneIcons } from '../../icons/SceneIcons';
export type { SceneExportFileNames } from '../sceneExport';

/**
 * Props for `CrystalToolkitScene` — interactive React + Three.js crystal structure viewer.
 */
export interface CrystalToolkitSceneProps extends SceneViewportCommonProps {}

const STATIC_SCENE_RUNTIME: SceneViewportRuntimeOptions = {
  removeListeners: false,
  animateOnMount: false,
  recreateOnDataChange: false,
  bypassRenderingOnData: true
};

/**
 * Interactive 3D crystal structure viewer built with React and Three.js.
 * Accepts data-driven `Scene JSON` payloads and renders a full viewer shell
 * with toolbar, fullscreen toggle, camera reset, image/3D export, and
 * pluggable settings/legend panel slots.
 */
export const CrystalToolkitScene: React.FC<CrystalToolkitSceneProps> = (props) => (
  <SceneViewport {...props} runtime={STATIC_SCENE_RUNTIME} />
);
