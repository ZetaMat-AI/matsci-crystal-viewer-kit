import React from 'react';
import {
  SceneViewport,
  type SceneViewportCommonProps,
  type SceneViewportRuntimeOptions
} from '../SceneViewport';

export type { CrystalToolkitSceneTexts } from '../sceneControlTexts';
export type { SceneExportFileNames } from '../sceneExport';

/**
 * Props for `CrystalToolkitAnimationScene` — animated crystal structure trajectory viewer.
 */
export interface CrystalToolkitAnimationSceneProps extends SceneViewportCommonProps {}

const ANIMATION_SCENE_RUNTIME: SceneViewportRuntimeOptions = {
  removeListeners: true,
  animateOnMount: true,
  recreateOnDataChange: false,
  bypassRenderingOnData: false
};

/**
 * Animated crystal structure viewer supporting continuous playback (`animation="play"`)
 * and timeline slider scrubbing (`animation="slider"`).
 */
export const CrystalToolkitAnimationScene: React.FC<CrystalToolkitAnimationSceneProps> = (props) => (
  <SceneViewport {...props} runtime={ANIMATION_SCENE_RUNTIME} />
);
