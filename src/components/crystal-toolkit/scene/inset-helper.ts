import * as THREE from 'three';
import { getSceneWithBackground } from './three_builder';
import { disposeSceneHierarchy } from '../utils';
import { ThreePosition } from './constants';
import type { SceneJsonObject } from './scene-types';

export enum ScenePosition {
  NW = 'NW',
  NE = 'NE',
  SE = 'SE',
  SW = 'SW',
  HIDDEN = 'HIDDEN',
}

const MIN_SIZE = 50;
const DEFAULT_SIZE = 130;
const DEFAULT_AXIS_LABELS = ['a', 'b', 'c'] as const;
const AXIS_LABEL_CANVAS_SIZE = 128;

type InsetSceneJson = SceneJsonObject & Record<string, any>;

interface AxisArrowSpec {
  label: string;
  start: THREE.Vector3;
  end: THREE.Vector3;
  length: number;
}

type InsetRendererLike =
  | THREE.WebGLRenderer
  | { render(scene: THREE.Scene, camera: THREE.Camera): void };

export interface InsetController {
  readonly helper?: THREE.CameraHelper;
  setAxis(axis: THREE.Object3D, axisJson: InsetSceneJson): void;
  updateViewportsize(size: number, padding: number): void;
  showObject(selection: THREE.Object3D[]): void;
  showAxis(): void;
  updateSelectedObject(object: THREE.Object3D, objectJson: Partial<SceneJsonObject>): void;
  render(renderer: InsetRendererLike, origin: [number, number]): void;
  getPadding(): number;
  getSize(): number;
  onDestroy(): void;
}

type InsetState = {
  detailedObject: THREE.Object3D;
  axisJson: InsetSceneJson;
  axis: THREE.Object3D;
  axisLabels: THREE.Group | null;
  axisOrigin: ThreePosition | null;
  axisHalfExtent: number | null;
  origin: ThreePosition;
  cameraToFollow: THREE.Camera;
  insetWidth: number;
  insetHeight: number;
  insetPadding: number;
  axisPadding: number;
};

function extractAxisArrowSpecs(axisJson: InsetSceneJson): AxisArrowSpec[] {
  const contents = Array.isArray(axisJson?.contents) ? axisJson.contents : [];
  const specs: AxisArrowSpec[] = [];

  for (const entry of contents) {
    if (!entry || entry.type !== 'arrows' || !Array.isArray(entry.positionPairs)) {
      continue;
    }
    const firstPair = entry.positionPairs[0];
    if (
      !Array.isArray(firstPair) ||
      firstPair.length < 2 ||
      !Array.isArray(firstPair[0]) ||
      !Array.isArray(firstPair[1])
    ) {
      continue;
    }
    const start = new THREE.Vector3(
      Number(firstPair[0][0]) || 0,
      Number(firstPair[0][1]) || 0,
      Number(firstPair[0][2]) || 0
    );
    const end = new THREE.Vector3(
      Number(firstPair[1][0]) || 0,
      Number(firstPair[1][1]) || 0,
      Number(firstPair[1][2]) || 0
    );
    const length = end.distanceTo(start);
    if (!(length > 1e-6)) {
      continue;
    }
    const rawLabel = (entry as Record<string, unknown>).label;
    const label =
      typeof rawLabel === 'string' && rawLabel.trim()
        ? rawLabel.trim()
        : DEFAULT_AXIS_LABELS[specs.length];
    if (!label) {
      continue;
    }
    specs.push({ label, start, end, length });
  }

  return specs;
}

function createAxisLabelTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = AXIS_LABEL_CANVAS_SIZE;
  canvas.height = AXIS_LABEL_CANVAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  ctx.clearRect(0, 0, AXIS_LABEL_CANVAS_SIZE, AXIS_LABEL_CANVAS_SIZE);
  ctx.font = '700 84px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.strokeText(text, AXIS_LABEL_CANVAS_SIZE / 2, AXIS_LABEL_CANVAS_SIZE / 2 + 2);
  ctx.fillStyle = '#0f172a';
  ctx.fillText(text, AXIS_LABEL_CANVAS_SIZE / 2, AXIS_LABEL_CANVAS_SIZE / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function buildAxisLabelsGroup(axisJson: InsetSceneJson): {
  group: THREE.Group | null;
  origin: ThreePosition | null;
  halfExtent: number | null;
} {
  const specs = extractAxisArrowSpecs(axisJson);
  if (specs.length === 0) {
    return { group: null, origin: null, halfExtent: null };
  }

  const originVec = specs[0].start.clone();
  let maxTipRadius = 0;
  const group = new THREE.Group();
  group.name = 'mcv-axis-labels';

  for (const spec of specs) {
    const tipRadius = spec.end.distanceTo(originVec);
    if (tipRadius > maxTipRadius) {
      maxTipRadius = tipRadius;
    }

    const dir = spec.end.clone().sub(spec.start).normalize();
    const labelPos = spec.end.clone().addScaledVector(dir, Math.max(0.24, spec.length * 0.28));
    const texture = createAxisLabelTexture(spec.label);
    const material = new THREE.SpriteMaterial({
      ...(texture ? { map: texture } : {}),
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = `mcv-axis-label-${spec.label}`;
    sprite.position.copy(labelPos);
    const spriteSize = Math.max(0.32, spec.length * 0.44);
    sprite.scale.set(spriteSize, spriteSize, 1);
    sprite.renderOrder = 10;
    group.add(sprite);
  }

  const halfExtent = maxTipRadius > 1e-6 ? maxTipRadius * 1.52 : null;
  return {
    group,
    origin: [originVec.x, originVec.y, originVec.z],
    halfExtent
  };
}

function setupInsetCamera(
  state: InsetState,
  insetCamera: THREE.OrthographicCamera,
  frontRotation: THREE.Euler
) {
  if (!state.detailedObject) {
    console.warn('setup should not be called if no detailedObject is there');
    return;
  }

  const showingAxis = state.detailedObject === state.axis;
  let halfExtent: number;
  let [x, y, z] = state.origin;

  if (showingAxis && state.axisHalfExtent && state.axisOrigin) {
    halfExtent = state.axisHalfExtent;
    [x, y, z] = state.axisOrigin;
  } else {
    const box = new THREE.Box3().setFromObject(state.detailedObject);
    halfExtent = Math.max(
      box.max.x - box.min.x,
      box.max.y - box.min.y,
      box.max.z - box.min.z
    );
  }

  insetCamera.position.set(x, y, z);
  insetCamera.left = insetCamera.bottom = insetCamera.near = -halfExtent;
  insetCamera.right = insetCamera.top = insetCamera.far = halfExtent;
  insetCamera.rotation.set(
    frontRotation.x,
    frontRotation.y,
    frontRotation.z,
    frontRotation.order
  );
  insetCamera.zoom = 1;
  insetCamera.updateProjectionMatrix();
}

export function createInsetController(
  detailedObject: THREE.Object3D,
  axisJson: InsetSceneJson,
  baseScene: THREE.Scene,
  origin: ThreePosition,
  cameraToFollow: THREE.Camera,
  insetWidth = DEFAULT_SIZE,
  insetHeight = DEFAULT_SIZE,
  insetPadding = 0
): InsetController {
  const insetCamera = new THREE.OrthographicCamera(-4, 4, 4, -4, -10, 10);
  const frontRotation = cameraToFollow.rotation.clone();
  const scene = getSceneWithBackground({ transparentBackground: true, background: '#ffffff' });
  const initialLabels = buildAxisLabelsGroup(axisJson);
  const state: InsetState = {
    detailedObject,
    axisJson,
    axis: detailedObject,
    axisLabels: initialLabels.group,
    axisOrigin: initialLabels.origin,
    axisHalfExtent: initialLabels.halfExtent,
    origin,
    cameraToFollow,
    insetWidth,
    insetHeight,
    insetPadding,
    axisPadding: 0,
  };

  const baseLights = baseScene.getObjectByName('lights');
  if (!baseLights) {
    console.warn('no lights in base scene');
  } else {
    scene.add(baseLights.clone(true));
  }

  let helper: THREE.CameraHelper | undefined;

  if (state.detailedObject) {
    scene.add(state.detailedObject);
    if (state.axisLabels) {
      scene.add(state.axisLabels);
    }
    setupInsetCamera(state, insetCamera, frontRotation);
    helper = new THREE.CameraHelper(insetCamera);
    helper.update();
  }

  const syncAxisLabelsVisibility = () => {
    if (state.axisLabels) {
      state.axisLabels.visible = state.detailedObject === state.axis;
    }
  };

  return {
    get helper() {
      return helper;
    },
    setAxis(axis, nextAxisJson) {
      const previousAxis = state.axis;
      const previousLabels = state.axisLabels;
      const wasShowingPreviousAxis = Boolean(previousAxis && state.detailedObject === previousAxis);
      const nextLabels = buildAxisLabelsGroup(nextAxisJson);

      if (previousLabels) {
        scene.remove(previousLabels);
        disposeSceneHierarchy(previousLabels);
      }

      state.axis = axis;
      state.axisJson = nextAxisJson;
      state.axisLabels = nextLabels.group;
      state.axisOrigin = nextLabels.origin;
      state.axisHalfExtent = nextLabels.halfExtent;

      if (state.axisLabels) {
        scene.add(state.axisLabels);
      }

      if (previousAxis && previousAxis !== axis) {
        if (wasShowingPreviousAxis) {
          this.updateSelectedObject(axis, nextAxisJson);
        }
        disposeSceneHierarchy(previousAxis);
      } else if (wasShowingPreviousAxis) {
        setupInsetCamera(state, insetCamera, frontRotation);
      }

      syncAxisLabelsVisibility();
    },
    updateViewportsize(size, padding) {
      if (size == null || padding == null) {
        console.warn('fallback to default settings when resizing');
        return;
      }

      state.insetPadding = padding;
      const resolvedSize = size < MIN_SIZE ? MIN_SIZE : size;
      if (resolvedSize !== state.insetHeight) {
        state.insetWidth = resolvedSize;
        state.insetHeight = resolvedSize;
        setupInsetCamera(state, insetCamera, frontRotation);
      }
    },
    showObject(selection) {
      const object = new THREE.Object3D();
      object.add(
        ...selection.map((item) => {
          const clone = item.clone();
          clone.matrixAutoUpdate = false;
          return clone;
        })
      );
      this.updateSelectedObject(object, {});
    },
    showAxis() {
      if (state.detailedObject === state.axis) {
        syncAxisLabelsVisibility();
        return;
      }
      this.updateSelectedObject(state.axis, state.axisJson);
    },
    updateSelectedObject(object, objectJson) {
      scene.remove(state.detailedObject);
      state.detailedObject = object;
      scene.add(state.detailedObject);

      if (object === state.axis && state.axisOrigin) {
        state.origin = state.axisOrigin;
      } else if (objectJson.origin) {
        state.origin = objectJson.origin;
      } else {
        const box = new THREE.Box3().setFromObject(state.detailedObject);
        let center = new THREE.Vector3();
        box.getCenter(center);
        center = object.localToWorld(center);
        state.origin = [center.x, center.y, center.z];
      }

      syncAxisLabelsVisibility();
      setupInsetCamera(state, insetCamera, frontRotation);
    },
    render(renderer, [x, y]) {
      if (!(renderer instanceof THREE.WebGLRenderer) || !state.detailedObject) {
        return;
      }

      renderer.setScissorTest(true);
      renderer.setScissor(x, y, state.insetWidth, state.insetHeight);
      renderer.setViewport(x, y, state.insetWidth, state.insetHeight);
      insetCamera.rotation.copy(state.cameraToFollow.rotation);
      insetCamera.updateProjectionMatrix();
      renderer.render(scene, insetCamera);
      renderer.clearDepth();
      renderer.setScissorTest(false);
    },
    getPadding() {
      return state.insetPadding;
    },
    getSize() {
      return state.insetWidth;
    },
    onDestroy() {
      disposeSceneHierarchy(scene);
      state.axisLabels = null;
      state.cameraToFollow = null as unknown as THREE.Camera;
      state.detailedObject = null as unknown as THREE.Object3D;
    },
  };
}
