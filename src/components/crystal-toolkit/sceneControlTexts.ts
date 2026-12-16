export interface CrystalToolkitSceneTexts {
  enterFullScreen: string;
  exitFullScreen: string;
  showSettings: string;
  hideSettings: string;
  measure: string;
  exitMeasure: string;
  measureDistance: string;
  measureAngle: string;
  measureDihedral: string;
  measureKeepMultiple: string;
  measureClear: string;
  measureHintDistance: string;
  measureHintAngle: string;
  measureHintDihedral: string;
  returnToOriginalPosition: string;
  downloadVisualizationAs: string;
  exportAs: string;
  moreActions: string;
  screenshotPng: string;
  modelGltf: string;
  modelGlb: string;
  augmentedRealityIosOnly: string;
}

export const DEFAULT_CRYSTAL_TOOLKIT_SCENE_TEXTS: CrystalToolkitSceneTexts = {
  enterFullScreen: 'Full screen',
  exitFullScreen: 'Exit full screen',
  showSettings: 'Show settings',
  hideSettings: 'Hide settings',
  measure: 'Measure bond length & angle',
  exitMeasure: 'Exit measurement mode',
  measureDistance: 'Distance',
  measureAngle: 'Angle',
  measureDihedral: 'Dihedral',
  measureKeepMultiple: 'Multi',
  measureClear: 'Clear',
  measureHintDistance: 'Click 2 atoms to measure bond length',
  measureHintAngle: 'Click 3 atoms (A–B–C) to measure bond angle',
  measureHintDihedral: 'Click 4 atoms (A–B–C–D) to measure dihedral',
  returnToOriginalPosition: 'Return to original position',
  downloadVisualizationAs: 'Download visualization as',
  exportAs: 'Export as',
  moreActions: 'More actions',
  screenshotPng: 'Screenshot (PNG)',
  modelGltf: '3D Model (GLTF)',
  modelGlb: '3D Model (GLB)',
  augmentedRealityIosOnly: 'Augmented Reality (iOS devices only)',
};
