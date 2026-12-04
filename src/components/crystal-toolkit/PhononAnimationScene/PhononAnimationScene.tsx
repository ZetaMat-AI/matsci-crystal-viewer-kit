import React from 'react';
import {
  SceneViewport,
  type SceneViewportCommonProps,
  type SceneViewportRuntimeOptions
} from '../SceneViewport';

export type { CrystalToolkitSceneTexts } from '../sceneControlTexts';
export type { SceneExportFileNames } from '../sceneExport';

/**
 * Props for `PhononAnimationScene` — phonon lattice vibration viewer.
 */
export interface PhononAnimationSceneProps extends SceneViewportCommonProps {}

const PHONON_SCENE_RUNTIME: SceneViewportRuntimeOptions = {
  removeListeners: true,
  animateOnMount: true,
  recreateOnDataChange: true,
  bypassRenderingOnData: false
};

/**
 * Phonon vibration and position-trajectory viewer built on React and Three.js.
 * Recreates the animation runtime whenever phonon mode `data` changes.
 */
export const PhononAnimationScene: React.FC<PhononAnimationSceneProps> = (props) => (
  <SceneViewport {...props} runtime={PHONON_SCENE_RUNTIME} />
);
