import * as THREE from 'three';
import { Object3D, Quaternion, Vector3, WebGLRenderer } from 'three';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { SVGRenderer } from 'three/examples/jsm/renderers/SVGRenderer.js';
import {
  AnimationStyle,
  CameraAxis,
  Control,
  defaults,
  Renderer,
  ThreePosition
} from './constants';
import { createTooltipController, type TooltipController } from './tooltip-helper';
import { createInsetController, type InsetController, ScenePosition } from './inset-helper';
import { getSceneWithBackground, ThreeBuilder } from './three_builder';
import type { DebugController } from './debug-helper';
import { disposeSceneHierarchy } from '../utils';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { SceneJsonObject } from './scene-types';
import { createAnimationController, type AnimationController } from './animation-helper';
import { createPhononAnimationController } from './phonon-animation-helper';
import {
  createSceneControlsController,
  type SceneControls,
  type SceneControlsController
} from './scene-controls';
import {
  createSelectionController,
  type SelectionController,
  type SelectionPersistence
} from './selection-controller';
import {
  createHighlightController,
  HIGHLIGHTS_GROUP_NAME,
  type HighlightController,
  type SceneHighlightsProp
} from './highlight-controller';
import {
  createMeasurementController,
  MEASUREMENTS_GROUP_NAME,
  type MeasurementController,
  type SceneMeasurementAtom,
  type SceneMeasurementProp,
  type SceneMeasurementSnapshot
} from './measurement-controller';
import { buildSceneGraph } from './scene-graph';
import { reconcileSceneGraph } from './scene-reconciler';
import {
  applyOrthographicCameraFrame,
  calculateCameraFrame,
  applyOrthographicCameraAspect,
  createOrthographicCamera
} from './scene-camera';
import {
  createSceneInteractionController,
  type SceneInteractionController,
  type SceneInteractionReference
} from './scene-interaction';
import {
  createSceneObjectRegistry,
  type SceneObjectRegistry
} from './scene-object-registry';
import { createSceneHitTester, type SceneHitTester } from './scene-hit-test';
import { CameraState } from '../CameraContextProvider/camera-reducer';

type SceneJsonLike = SceneJsonObject & Record<string, any>;
type SceneSettings = typeof defaults & Record<string, any>;
type VisibilityMap = Record<string, boolean>;
type SceneClickReference = SceneInteractionReference<SceneJsonLike>;
type SceneSize = { width: number; height: number };

export interface SceneUpdateOptions {
  /**
   * Reconcile the incoming Scene JSON in-place against the currently mounted
   * Three.js scene graph when compatible, falling back to a full rebuild otherwise.
   * @default false
   */
  incremental?: boolean;
  /**
   * Keep the current camera position, orientation, and zoom instead of
   * re-framing the scene via `setupCamera`.
   * @default false
   */
  preserveCamera?: boolean;
}

export interface SceneUpdateResult {
  mode: 'patched' | 'rebuilt';
  changed: boolean;
}

export interface SceneContextMenuEvent {
  /** Hit clickable Scene JSON object, or null when right-clicking empty canvas. */
  object: SceneJsonObject | null;
  /** Viewport client X coordinate of the triggering mouse/pointer event. */
  clientX: number;
  /** Viewport client Y coordinate of the triggering mouse/pointer event. */
  clientY: number;
  /** Canvas-local X coordinate. */
  offsetX: number;
  /** Canvas-local Y coordinate. */
  offsetY: number;
  /** Instance index when hitting an InstancedMesh. */
  instanceId?: number;
  /** Underlying DOM pointer/mouse event. */
  event: MouseEvent;
}

const scratchWorldMatrix = new THREE.Matrix4();
const scratchInstanceMatrix = new THREE.Matrix4();
const scratchProjectedPoint = new THREE.Vector3();
const scratchBoundingBox = new THREE.Box3();
const scratchBoxCorners = Array.from({ length: 8 }, () => new THREE.Vector3());

export default class Scene {
  // THREE.Color already resolves CSS hex colors into the renderer's working color space.
  private static readonly SELECTION_OUTLINE_COLOR: [number, number, number] = [
    0.0021246888847058823,
    0.030713443727452196,
    0.1912016827303171
  ];
  private destroyed = false;
  private controlsInitTimer: ReturnType<typeof setTimeout> | null = null;
  private animationStyleTimer: ReturnType<typeof setTimeout> | null = null;
  private pausedByVisibility = false;
  private currentSceneRootName: string | null = null;
  private currentRootObject: THREE.Object3D | null = null;
  private currentSceneJson: SceneJsonLike | null = null;
  private neutralAxisBuilder: ThreeBuilder | null = null;
  private debugLoadRequestId = 0;
  private settings: SceneSettings;
  private renderer!: THREE.WebGLRenderer | SVGRenderer;
  private labelRenderer!: CSS2DRenderer;
  public scene!: THREE.Scene; // expose getter instead
  private cachedMountNodeSize!: SceneSize;
  private camera!: THREE.OrthographicCamera;
  private cameraBaseHalfExtent = 100;
  private cameraState?: CameraState;
  private frameId?: number;
  private controls: SceneControls | null = null;
  private controlsController: SceneControlsController | null = null;
  private interactionController: SceneInteractionController | null = null;
  private objectRegistry: SceneObjectRegistry<SceneJsonLike> = createSceneObjectRegistry();
  private hitTester: SceneHitTester<SceneJsonLike>;
  private tooltipHelper: TooltipController = createTooltipController();
  private axis!: Object3D;
  private axisJson: SceneJsonLike | null = null;
  private inset!: InsetController;
  private inletPosition!: ScenePosition;
  private objectBuilder: ThreeBuilder;
  private clickCallback: (objects: SceneJsonLike[]) => void;
  private contextMenuCallback?: (payload: SceneContextMenuEvent) => void;
  private debugHelper: DebugController | null = null;
  private readonly raycaster = new THREE.Raycaster();

  private outline!: OutlineEffect;
  private outlineScene = new THREE.Scene();
  private selectionController: SelectionController<SceneJsonLike>;
  private highlightController!: HighlightController;
  private currentHighlights: SceneHighlightsProp | undefined = undefined;
  private measurementController!: MeasurementController;

  private threeUUIDTojsonObject: Record<string, SceneJsonLike> = {};
  private computeIdToThree: { [id: string]: THREE.Object3D } = {};
  private objectNameIndex = new Map<string, THREE.Object3D>();

  // handle multiSelection via shift key
  private isMultiSelectionEnabled = false;
  private animationHelper: AnimationController;
  private outlineDirty = false;
  private mainViewportConfigured = false;
  private resizeFrameId?: number;
  private pendingRenderFrameId?: number;
  private screenSelectionLayer: HTMLDivElement | null = null;
  private screenSelectionIndicators = new Map<string, HTMLDivElement>();

  private cacheMountBBox(mountNode: Element) {
    this.cachedMountNodeSize = { width: mountNode.clientWidth, height: mountNode.clientHeight };
  }

  private getCachedMountBBox() {
    return this.cachedMountNodeSize;
  }

  private getRendererPixelRatio(width: number, height: number) {
    const devicePixelRatio = window.devicePixelRatio || 1;
    const maxPixelRatio =
      typeof this.settings.maxPixelRatio === 'number' && this.settings.maxPixelRatio > 0
        ? this.settings.maxPixelRatio
        : 2;
    const devicePixelRatioCap = Math.min(devicePixelRatio, maxPixelRatio);

    if (
      !this.settings.adaptivePixelRatio ||
      width <= 0 ||
      height <= 0 ||
      typeof this.settings.maxRenderPixels !== 'number' ||
      this.settings.maxRenderPixels <= 0
    ) {
      return devicePixelRatioCap;
    }

    const viewportPixelRatio = Math.sqrt(this.settings.maxRenderPixels / (width * height));
    return Math.min(devicePixelRatioCap, Math.max(0.75, viewportPixelRatio));
  }

  private syncRendererPixelRatio(renderer: WebGLRenderer, width: number, height: number) {
    const nextPixelRatio = this.getRendererPixelRatio(width, height);
    if (Math.abs(renderer.getPixelRatio() - nextPixelRatio) < 0.01) {
      return false;
    }

    renderer.setPixelRatio(nextPixelRatio);
    return true;
  }

  private getRendererMountNode() {
    return this.renderer?.domElement?.parentElement ?? null;
  }

  private determineSceneRenderer() {
    switch (this.settings.renderer) {
      case Renderer.WEBGL: {
        const renderer = new THREE.WebGLRenderer({
          antialias: this.settings.antialias,
          alpha: this.settings.transparentBackground
        });
        renderer.autoClear = false;
        const { width, height } = this.getCachedMountBBox();
        renderer.setPixelRatio(this.getRendererPixelRatio(width, height));
        renderer.setClearColor(0xffffff, 0.0);
        return renderer;
      }
      case Renderer.SVG: {
        return new SVGRenderer();
      }
      default: {
        console.error('Invalid renderer passed', this.settings.renderer);
        return null;
      }
    }
  }

  private configureSceneRenderer(mountNode: Element) {
    const renderer = this.determineSceneRenderer();
    if (!renderer) {
      throw new Error('No renderer');
    }

    this.renderer = renderer;
    const { width, height } = this.getCachedMountBBox();
    if (renderer instanceof WebGLRenderer) {
      this.syncRendererPixelRatio(renderer, width, height);
    }
    this.renderer.setSize(width, height);
    this.mainViewportConfigured = false;
    if (this.renderer instanceof WebGLRenderer) {
      this.syncMainViewport(this.renderer, { width, height });
    }
    //TODO(chab) This should be simpler
    mountNode.appendChild(this.renderer.domElement);
  }

  private applyLabelRendererLayout(width: number, height: number) {
    this.labelRenderer.setSize(width, height);
    this.labelRenderer.domElement.style.position = 'relative';
    this.labelRenderer.domElement.style.top = `-${height}px`;
    this.labelRenderer.domElement.style.zIndex = '12';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
  }

  private configureLabelRenderer(mountNode: Element) {
    const labelRenderer = new CSS2DRenderer();
    this.labelRenderer = labelRenderer;
    const width = mountNode.clientWidth;
    const height = mountNode.clientHeight;
    this.applyLabelRendererLayout(width, height);
    mountNode.appendChild(labelRenderer.domElement);
  }

  private initializeSceneCore() {
    this.scene = getSceneWithBackground(this.settings);
    this.objectRegistry.reset();
    this.objectNameIndex.clear();
    this.camera = new THREE.OrthographicCamera(100, 100, 100, 100, 100);
    this.scene.add(this.objectBuilder.makeLights(this.settings.lights as any));
    this.scene.add(this.tooltipHelper.tooltip);
    this.scene.add(this.camera);
  }

  private attachInteractionListeners() {
    this.interactionController = createSceneInteractionController({
      tooltipController: this.tooltipHelper,
      renderer: this.renderer,
      domElement: this.renderer.domElement as HTMLElement,
      isMeasurementEnabled: () => this.measurementController?.isEnabled() ?? false,
      getClickableObjects: () =>
        this.measurementController?.isEnabled()
          ? this.objectRegistry.getSphereObjects()
          : this.objectRegistry.getClickableObjects(),
      getInteractiveObjects: () => {
        if (!this.measurementController?.isEnabled()) {
          return this.objectRegistry.getInteractiveObjects();
        }
        const spheres = this.objectRegistry.getSphereObjects();
        const interactive = this.objectRegistry.getInteractiveObjects();
        if (interactive.length === 0) {
          return spheres;
        }
        return Array.from(new Set([...spheres, ...interactive]));
      },
      getClickedReference: (clientX, clientY, objectsToCheck) =>
        this.hitTester.getClickedReference(clientX, clientY, objectsToCheck),
      getIntersectedReferences: (clientX, clientY, objectsToCheck) =>
        this.hitTester.getIntersectedReferences(clientX, clientY, objectsToCheck),
      renderScene: () => this.renderScene(),
      onClickReference: (reference, event, meta) =>
        this.onClickImplementation(reference, event, meta),
      hasContextMenuHandler: () => Boolean(this.contextMenuCallback),
      onContextMenuReference: (reference, event, local) =>
        this.onContextMenuImplementation(reference, event, local)
    });
    this.renderer.domElement.addEventListener(
      'pointerdown',
      this.interactionController.pointerDownListener
    );
    this.renderer.domElement.addEventListener(
      'pointerup',
      this.interactionController.pointerUpListener
    );
    this.renderer.domElement.addEventListener(
      'pointercancel',
      this.interactionController.pointerCancelListener
    );
    this.renderer.domElement.addEventListener('mousemove', this.interactionController.mouseMoveListener);
    this.renderer.domElement.addEventListener('mouseleave', this.interactionController.mouseLeaveListener);
    this.renderer.domElement.addEventListener('click', this.interactionController.clickListener);
    this.renderer.domElement.addEventListener(
      'contextmenu',
      this.interactionController.contextMenuListener
    );
  }

  private scheduleControlsInitialization() {
    this.controlsInitTimer = setTimeout(() => {
      this.controlsInitTimer = null;
      this.configureControls();
    }, 0);
  }

  private configureScene() {
    if (this.destroyed || !this.renderer?.domElement) {
      return;
    }
    this.initializeSceneCore();
    this.attachInteractionListeners();
    this.scheduleControlsInitialization();
  }

  private configureControls() {
    if (this.destroyed || !this.renderer?.domElement) {
      return;
    }
    this.controlsController?.dispose();
    this.controlsController = createSceneControlsController({
      camera: this.camera,
      domElement: this.renderer.domElement as HTMLElement,
      controlType: this.settings.controls as Control,
      staticScene: this.settings.staticScene,
      animation: this.settings.animation as AnimationStyle,
      dispatchCamera: this.dispatch,
      getWorldUnitsPerPixel: () => this.getCameraWorldUnitsPerPixel(),
      flushCamera: this.flushCameraDispatch,
      renderScene: () => this.scheduleRender(),
      startAnimationLoop: () => this.start()
    });
    this.controls = this.controlsController.controls;
  }

  public getRenderer() {
    return this.renderer;
  }

  public getHoverPickingPasses() {
    return this.interactionController?.getHoverPickingPasses() ?? 0;
  }

  public attachToMountNode(mountNode: Element) {
    if (this.destroyed || !this.renderer?.domElement || !this.labelRenderer?.domElement) {
      return;
    }

    if (this.renderer.domElement.parentElement !== mountNode) {
      mountNode.appendChild(this.renderer.domElement);
    }
    if (this.labelRenderer.domElement.parentElement !== mountNode) {
      mountNode.appendChild(this.labelRenderer.domElement);
    }

    this.attachScreenSelectionLayer(mountNode);

    this.cacheMountBBox(mountNode);
    this.mainViewportConfigured = false;
    this.scheduleRendererResize();
  }

  private attachScreenSelectionLayer(mountNode: Element) {
    if (this.settings.selectionIndicator !== 'screen-box' || typeof document === 'undefined') {
      return;
    }

    if (!this.screenSelectionLayer) {
      this.screenSelectionLayer = document.createElement('div');
      this.screenSelectionLayer.className = 'ms-selection-indicator-layer';
      this.screenSelectionLayer.setAttribute('aria-hidden', 'true');
    }

    if (this.screenSelectionLayer.parentElement !== mountNode) {
      mountNode.appendChild(this.screenSelectionLayer);
    }
  }

  private clearScreenSelectionIndicators() {
    this.screenSelectionIndicators.forEach((indicator) => indicator.remove());
    this.screenSelectionIndicators.clear();
    if (this.screenSelectionLayer) {
      this.screenSelectionLayer.hidden = true;
    }
  }

  private getProjectedGeometryBounds(selectedObject: THREE.Object3D, width: number, height: number) {
    let meshCandidate: THREE.Mesh | null = null;
    selectedObject.traverse((object) => {
      if (
        !meshCandidate &&
        object instanceof THREE.Mesh &&
        object.geometry.getAttribute('position')
      ) {
        meshCandidate = object;
      }
    });

    if (!meshCandidate) {
      return null;
    }

    const mesh = meshCandidate as THREE.Mesh;
    const positionAttribute = mesh.geometry.getAttribute('position');
    if (!positionAttribute || positionAttribute.count === 0) {
      return null;
    }

    scratchWorldMatrix.copy(mesh.matrixWorld);
    if (mesh instanceof THREE.InstancedMesh) {
      if (mesh.count === 0) {
        return null;
      }

      mesh.getMatrixAt(0, scratchInstanceMatrix);
      scratchWorldMatrix.multiply(scratchInstanceMatrix);
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let index = 0; index < positionAttribute.count; index += 1) {
      scratchProjectedPoint.fromBufferAttribute(positionAttribute, index).applyMatrix4(scratchWorldMatrix);
      scratchProjectedPoint.project(this.camera);

      if (
        !Number.isFinite(scratchProjectedPoint.x) ||
        !Number.isFinite(scratchProjectedPoint.y) ||
        !Number.isFinite(scratchProjectedPoint.z)
      ) {
        continue;
      }

      const screenX = ((scratchProjectedPoint.x + 1) / 2) * width;
      const screenY = ((1 - scratchProjectedPoint.y) / 2) * height;
      minX = Math.min(minX, screenX);
      maxX = Math.max(maxX, screenX);
      minY = Math.min(minY, screenY);
      maxY = Math.max(maxY, screenY);
    }

    if (![minX, maxX, minY, maxY].every(Number.isFinite)) {
      return null;
    }

    return { minX, maxX, minY, maxY };
  }

  private updateScreenSelectionIndicators() {
    if (
      this.settings.selectionIndicator !== 'screen-box' ||
      !this.screenSelectionLayer ||
      !this.camera
    ) {
      return;
    }

    if (
      this.highlightController?.shouldSuppressSelectionIndicator() ||
      this.measurementController?.shouldSuppressSelectionIndicator()
    ) {
      this.clearScreenSelectionIndicators();
      return;
    }

    const selectionLayer = this.screenSelectionLayer;
    const selectedObjects = this.selectionController.getOutlineChildren();
    if (selectedObjects.length === 0) {
      this.clearScreenSelectionIndicators();
      return;
    }

    const { width, height } = this.getCachedMountBBox();
    if (width <= 0 || height <= 0) {
      this.clearScreenSelectionIndicators();
      return;
    }

    this.outlineScene.updateMatrixWorld(true);
    selectionLayer.hidden = false;
    const activeKeys = new Set<string>();

    selectedObjects.forEach((selectedObject, index) => {
      const key = `${selectedObject.uuid}:${index}`;
      activeKeys.add(key);
      const jsonObject = this.threeUUIDTojsonObject[selectedObject.uuid];
      const indicator =
        this.screenSelectionIndicators.get(key) ?? document.createElement('div');
      indicator.className = 'ms-selection-indicator';
      const isSphere = jsonObject?.type === 'spheres';
      indicator.dataset.shape = isSphere ? 'circle' : 'box';

      const projectedGeometryBounds = this.getProjectedGeometryBounds(selectedObject, width, height);
      if (projectedGeometryBounds) {
        const geometryWidth = projectedGeometryBounds.maxX - projectedGeometryBounds.minX;
        const geometryHeight = projectedGeometryBounds.maxY - projectedGeometryBounds.minY;
        const padding = isSphere ? 2 : 6;
        const indicatorWidth = Math.min(
          width,
          Math.max(6, (isSphere ? Math.max(geometryWidth, geometryHeight) : geometryWidth) + padding * 2)
        );
        const indicatorHeight = Math.min(
          height,
          Math.max(6, (isSphere ? Math.max(geometryWidth, geometryHeight) : geometryHeight) + padding * 2)
        );
        const centerX = (projectedGeometryBounds.minX + projectedGeometryBounds.maxX) / 2;
        const centerY = (projectedGeometryBounds.minY + projectedGeometryBounds.maxY) / 2;
        const left = centerX - indicatorWidth / 2;
        const top = centerY - indicatorHeight / 2;
        const visible =
          left < width && left + indicatorWidth > 0 && top < height && top + indicatorHeight > 0;

        indicator.hidden = !visible;
        indicator.style.width = `${indicatorWidth}px`;
        indicator.style.height = `${indicatorHeight}px`;
        indicator.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        if (indicator.parentElement !== selectionLayer) {
          selectionLayer.appendChild(indicator);
        }
        this.screenSelectionIndicators.set(key, indicator);
        return;
      }

      scratchBoundingBox.setFromObject(selectedObject);
      if (scratchBoundingBox.isEmpty()) {
        indicator.hidden = true;
        if (indicator.parentElement !== selectionLayer) {
          selectionLayer.appendChild(indicator);
        }
        this.screenSelectionIndicators.set(key, indicator);
        return;
      }

      scratchBoxCorners[0].set(scratchBoundingBox.min.x, scratchBoundingBox.min.y, scratchBoundingBox.min.z);
      scratchBoxCorners[1].set(scratchBoundingBox.min.x, scratchBoundingBox.min.y, scratchBoundingBox.max.z);
      scratchBoxCorners[2].set(scratchBoundingBox.min.x, scratchBoundingBox.max.y, scratchBoundingBox.min.z);
      scratchBoxCorners[3].set(scratchBoundingBox.min.x, scratchBoundingBox.max.y, scratchBoundingBox.max.z);
      scratchBoxCorners[4].set(scratchBoundingBox.max.x, scratchBoundingBox.min.y, scratchBoundingBox.min.z);
      scratchBoxCorners[5].set(scratchBoundingBox.max.x, scratchBoundingBox.min.y, scratchBoundingBox.max.z);
      scratchBoxCorners[6].set(scratchBoundingBox.max.x, scratchBoundingBox.max.y, scratchBoundingBox.min.z);
      scratchBoxCorners[7].set(scratchBoundingBox.max.x, scratchBoundingBox.max.y, scratchBoundingBox.max.z);

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let cornerIdx = 0; cornerIdx < 8; cornerIdx += 1) {
        const point = scratchBoxCorners[cornerIdx].project(this.camera);
        const screenX = ((point.x + 1) / 2) * width;
        const screenY = ((1 - point.y) / 2) * height;
        minX = Math.min(minX, screenX);
        maxX = Math.max(maxX, screenX);
        minY = Math.min(minY, screenY);
        maxY = Math.max(maxY, screenY);
      }
      const padding = jsonObject?.type === 'spheres' ? 2 : 6;
      const indicatorWidth = Math.min(width, Math.max(6, maxX - minX + padding * 2));
      const indicatorHeight = Math.min(height, Math.max(6, maxY - minY + padding * 2));
      const left = minX - padding;
      const top = minY - padding;
      const visible =
        left < width && left + indicatorWidth > 0 && top < height && top + indicatorHeight > 0;

      indicator.hidden = !visible;
      indicator.style.width = `${indicatorWidth}px`;
      indicator.style.height = `${indicatorHeight}px`;
      indicator.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      if (indicator.parentElement !== selectionLayer) {
        selectionLayer.appendChild(indicator);
      }
      this.screenSelectionIndicators.set(key, indicator);
    });

    this.screenSelectionIndicators.forEach((indicator, key) => {
      if (!activeKeys.has(key)) {
        indicator.remove();
        this.screenSelectionIndicators.delete(key);
      }
    });
  }

  public getCameraWorldUnitsPerPixel(): number | undefined {
    const height = this.cachedMountNodeSize.height;
    if (!this.camera || !(height > 0) || !(this.camera.zoom > 0)) {
      return undefined;
    }
    const frustumHeight = this.camera.top - this.camera.bottom;
    if (!(frustumHeight > 0)) {
      return undefined;
    }
    return frustumHeight / (this.camera.zoom * height);
  }

  private emitCurrentCameraState() {
    if (!this.camera || !this.dispatch) {
      return;
    }
    const controlsWithTarget = this.controls as (SceneControls & { target?: Vector3 }) | null;
    const target =
      controlsWithTarget?.target instanceof Vector3
        ? controlsWithTarget.target
        : this.scene.position;
    this.dispatch(
      this.camera.position,
      this.camera.quaternion,
      this.camera.zoom,
      target,
      this.getCameraWorldUnitsPerPixel()
    );
    this.flushCameraDispatch?.();
  }

  public updateCamera(position: Vector3, rotation?: Quaternion, zoom?: number, target?: Vector3) {
    this.camera.position.copy(position);
    if (zoom) {
      this.camera.zoom = zoom;
    }
    const resolvedTarget = target ?? this.scene.position;
    if (rotation) {
      this.camera.quaternion.copy(rotation);
      // Keep camera.up aligned with the new quaternion so TrackballControls/OrbitControls
      // never snap or twist around a stale/collinear up vector on subsequent interaction.
      this.camera.up.set(0, 1, 0).applyQuaternion(rotation);
    } else {
      this.camera.lookAt(resolvedTarget);
    }
    const controlsWithTarget = this.controls as (SceneControls & { target?: Vector3 }) | null;
    if (controlsWithTarget?.target instanceof Vector3) {
      controlsWithTarget.target.copy(resolvedTarget);
    }
    this.camera.updateProjectionMatrix(); // needed for the zoom
    this.renderScene();
  }

  private resolveMeasurementAtomFromClick(p: SceneClickReference): SceneMeasurementAtom | null {
    if (!p?.object || !p.hitObject) {
      return null;
    }
    const { sceneObject, jsonObject, instanceId } = p.object;
    if (jsonObject?.type !== 'spheres') {
      return null;
    }

    const hitObject = p.hitObject;
    hitObject.updateWorldMatrix(true, false);
    const center = new THREE.Vector3();
    const worldScale = new THREE.Vector3(1, 1, 1);
    const scratchQuat = new THREE.Quaternion();
    let positionIndex = 0;
    let id = hitObject.uuid;
    let resolvedRadius: number | null = null;
    let resolvedColor: string | undefined;

    const instancedMesh = hitObject as THREE.InstancedMesh;
    if (instancedMesh.isInstancedMesh && typeof instanceId === 'number') {
      instancedMesh.getMatrixAt(instanceId, scratchInstanceMatrix);
      scratchWorldMatrix.multiplyMatrices(instancedMesh.matrixWorld, scratchInstanceMatrix);
      scratchWorldMatrix.decompose(center, scratchQuat, worldScale);
      const maxScale = Math.max(
        Math.abs(worldScale.x),
        Math.abs(worldScale.y),
        Math.abs(worldScale.z)
      );
      if (Number.isFinite(maxScale) && maxScale > 0) {
        resolvedRadius = maxScale;
      }
      if (instancedMesh.instanceColor) {
        const colorScratch = new THREE.Color();
        instancedMesh.getColorAt(instanceId, colorScratch);
        resolvedColor = `#${colorScratch.getHexString()}`;
      }
      positionIndex = instanceId;
      id = `${hitObject.uuid}:${instanceId}`;
    } else {
      hitObject.matrixWorld.decompose(center, scratchQuat, worldScale);
      const childIdx = sceneObject.children.indexOf(hitObject);
      if (childIdx >= 0) {
        positionIndex = childIdx;
      }
      const meshGeom = (hitObject as THREE.Mesh).geometry;
      if (meshGeom) {
        if (!meshGeom.boundingSphere) {
          meshGeom.computeBoundingSphere();
        }
        const geomRadius = meshGeom.boundingSphere?.radius ?? 0;
        const maxScale = Math.max(
          Math.abs(worldScale.x),
          Math.abs(worldScale.y),
          Math.abs(worldScale.z),
          1
        );
        if (Number.isFinite(geomRadius) && geomRadius > 0) {
          resolvedRadius = geomRadius * maxScale;
        }
      }
      const meshMat = (hitObject as THREE.Mesh).material as { color?: THREE.Color } | undefined;
      if (meshMat?.color && typeof meshMat.color.getHexString === 'function') {
        resolvedColor = `#${meshMat.color.getHexString()}`;
      }
    }

    if (!resolvedColor && typeof jsonObject.color === 'string' && jsonObject.color.trim()) {
      resolvedColor = jsonObject.color.trim();
    }

    const rawRadius =
      typeof jsonObject.radius === 'number' && Number.isFinite(jsonObject.radius) && jsonObject.radius > 0
        ? jsonObject.radius
        : 0.55;
    const sphereScale =
      typeof this.settings.sphereScale === 'number' && Number.isFinite(this.settings.sphereScale)
        ? this.settings.sphereScale
        : 1;
    const radius = resolvedRadius ?? rawRadius * sphereScale;

    let siteIndex: number | undefined;
    const rawMeta = Array.isArray(jsonObject._meta)
      ? jsonObject._meta[positionIndex] ?? jsonObject._meta[0]
      : jsonObject._meta ?? jsonObject;
    if (rawMeta && typeof rawMeta === 'object') {
      const candidate = (rawMeta as Record<string, unknown>).atom_idx ??
        (rawMeta as Record<string, unknown>).unit_cell_atom_idx;
      const resolved = Array.isArray(candidate) ? candidate[positionIndex] : candidate;
      if (typeof resolved === 'number' && Number.isInteger(resolved) && resolved >= 0) {
        siteIndex = resolved;
      }
    }

    let element: string | undefined;
    if (typeof jsonObject.element === 'string' && jsonObject.element.trim()) {
      element = jsonObject.element.trim();
    } else if (typeof jsonObject.tooltip === 'string' && jsonObject.tooltip.trim()) {
      const symbolMatch = jsonObject.tooltip.trim().match(/^([A-Z][a-z]?)/);
      if (symbolMatch) {
        element = symbolMatch[1];
      }
      if (siteIndex === undefined) {
        const idxMatch = jsonObject.tooltip.match(/index[:\s]*(\d+)/i);
        if (idxMatch) {
          siteIndex = Number(idxMatch[1]);
        }
      }
    }

    let label: string;
    if (element && siteIndex !== undefined) {
      label = `${element} #${siteIndex + 1}`;
    } else if (element) {
      label = element;
    } else if (typeof jsonObject.tooltip === 'string' && jsonObject.tooltip.trim()) {
      label = jsonObject.tooltip.trim().slice(0, 24);
    } else if (typeof jsonObject.name === 'string' && jsonObject.name.trim()) {
      label = jsonObject.name.trim();
    } else {
      label = 'Atom';
    }

    return {
      id,
      position: [center.x, center.y, center.z],
      radius,
      color: resolvedColor,
      element,
      label,
      siteIndex
    };
  }

  public setContextMenuCallback(callback?: (payload: SceneContextMenuEvent) => void) {
    this.contextMenuCallback = callback;
  }

  private onContextMenuImplementation(
    p: SceneClickReference,
    e: MouseEvent,
    local: { offsetX: number; offsetY: number }
  ) {
    if (!this.contextMenuCallback || this.measurementController?.isEnabled()) {
      return;
    }
    if (this.tooltipHelper.hideTooltipIfNeeded()) {
      this.renderScene();
    }
    this.contextMenuCallback({
      object: p?.object?.jsonObject ?? null,
      clientX: e.clientX,
      clientY: e.clientY,
      offsetX: local.offsetX,
      offsetY: local.offsetY,
      instanceId: p?.object?.instanceId,
      event: e
    });
  }

  private onClickImplementation(
    p: SceneClickReference,
    e: MouseEvent,
    meta?: { isDragClick: boolean }
  ) {
    if (this.measurementController?.isEnabled()) {
      if (meta?.isDragClick) {
        return;
      }
      const hoverCleared = this.tooltipHelper.hideTooltipIfNeeded();
      const atom = this.resolveMeasurementAtomFromClick(p);
      const changed = atom
        ? this.measurementController.pickAtom(atom)
        : this.measurementController.clearDraft();
      if (changed || hoverCleared) {
        this.renderScene();
      }
      return;
    }

    let needRedraw = false;
    if (p && p.object) {
      const { object } = p;
      if (object?.sceneObject) {
        needRedraw = this.selectionController.applySelection(
          {
            sceneObject: object.sceneObject as Object3D,
            jsonObject: object.jsonObject as SceneJsonLike,
            instanceId:
              this.settings.selectionMode === 'instance' ? object.instanceId : undefined
          },
          {
            multiSelectEnabled: this.isMultiSelectionEnabled,
            shiftKey: e.shiftKey
          }
        );
        if (needRedraw) {
          this.outlineDirty = true;
        }
      }
      this.clickCallback(this.selectionController.getSelectedObjects());
    } else {
      if (this.selectionController.hasSelection()) {
        this.clickCallback([]);
      }
      needRedraw = this.selectionController.clearSelection();
      if (needRedraw) {
        this.outlineDirty = true;
      }
    }

    if (this.settings.secondaryObjectView) {
      if (this.selectionController.hasOutlineChildren()) {
        this.refreshOutlineIfNeeded();
        this.inset.showObject(this.selectionController.getOutlineChildren());
      } else {
        this.inset.showAxis();
      }
    }
    needRedraw && this.renderScene();
  }

  public updateAnimationStyle(animationStyle: AnimationStyle) {
    if (this.destroyed) {
      return;
    }
    this.settings.animation = animationStyle;
    this.clearPendingAnimationStyleTimer();
    switch (animationStyle) {
      case AnimationStyle.SLIDER:
      case AnimationStyle.NONE: {
        this.pausedByVisibility = false;
        this.animationStyleTimer = setTimeout(() => {
          this.animationStyleTimer = null;
          this.stop();
        }, 0);
        break;
      }
      case AnimationStyle.PLAY: {
        this.animationStyleTimer = setTimeout(() => {
          this.animationStyleTimer = null;
          this.start();
        }, 0);
      }
    }
  }

  private readonly windowListener = () => this.scheduleRendererResize();

  private readonly visibilityListener = () => {
    if (this.destroyed || typeof document === 'undefined') {
      return;
    }
    if (document.hidden) {
      if (this.frameId != null) {
        this.pausedByVisibility = true;
        this.stop();
      }
      return;
    }
    if (this.pausedByVisibility) {
      this.pausedByVisibility = false;
      this.start();
    }
  };

  constructor(
    sceneJson: SceneJsonLike,
    domElement: Element,
    settings: Partial<SceneSettings>,
    size: number,
    padding: number,
    clickCallback: (objects: SceneJsonLike[]) => void,
    private dispatch: (
      p: Vector3,
      r: Quaternion,
      zoom: number,
      target?: Vector3,
      worldUnitsPerPixel?: number
    ) => void,
    private flushCameraDispatch?: () => void,
    private debugDOMElement?: Element,
    cameraState?: CameraState
  ) {
    this.settings = { ...defaults, ...settings };
    this.objectBuilder = new ThreeBuilder(this.settings);
    this.cameraState = cameraState;
    this.cacheMountBBox(domElement);
    this.configureSceneRenderer(domElement);
    this.configureLabelRenderer(domElement);
    this.hitTester = createSceneHitTester({
      raycaster: this.raycaster,
      getCamera: () => this.camera,
      getViewportSize: () => this.cachedMountNodeSize,
      resolveParentObject: (object, instanceId) =>
        this.measurementController?.isEnabled()
          ? (this.objectRegistry.getSphereParentObject(object, instanceId) ??
            this.objectRegistry.getParentObject(object, instanceId))
          : this.objectRegistry.getParentObject(object, instanceId)
    });
    this.configureScene();
    this.configurePostProcessing();
    this.clickCallback = clickCallback;
    (this.outlineScene as any).autoUpdate = false;
    this.selectionController = createSelectionController(this.outlineScene);
    this.highlightController = createHighlightController(this.scene);
    this.measurementController = createMeasurementController(this.scene, {
      onBeforeDimChange: () => {
        this.tooltipHelper.hideTooltipIfNeeded();
      }
    });
    const isPhonon = sceneJson?.app === 'phonon';
    this.animationHelper = isPhonon
      ? createPhononAnimationController(
          this.objectBuilder,
          sceneJson.amplitude,
          sceneJson.phases,
          sceneJson.omega,
          sceneJson.eigenVectors,
          sceneJson.velocity
        )
      : createAnimationController(this.objectBuilder);
    window.addEventListener('resize', this.windowListener, false);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.visibilityListener, false);
    }
    this.inset = createInsetController(
      this.axis,
      (this.axisJson ?? {}) as SceneJsonLike,
      this.scene,
      (sceneJson.origin ?? [0, 0, 0]) as ThreePosition,
      this.camera,
      size,
      size,
      padding
    );
    if (this.debugDOMElement) {
      void this.loadDebugHelper(this.debugDOMElement);
    }
    this.isMultiSelectionEnabled = this.settings.isMultiSelectionEnabled;
  }

  public updateSettings(
    nextSettings?: Partial<SceneSettings>,
    options?: { deferRender?: boolean; preserveCamera?: boolean }
  ): boolean {
    if (this.destroyed || !this.scene) {
      return false;
    }

    const deferRender = Boolean(options?.deferRender);
    const preserveCamera = Boolean(options?.preserveCamera);
    const prev = this.settings;
    const merged: SceneSettings = { ...defaults, ...nextSettings };
    this.settings = merged;
    this.isMultiSelectionEnabled = merged.isMultiSelectionEnabled;
    this.objectBuilder.updateSettings(merged);

    const needsRebuild =
      prev.sphereMode !== merged.sphereMode ||
      prev.cylinderMode !== merged.cylinderMode ||
      prev.sphereSegments !== merged.sphereSegments ||
      prev.cylinderSegments !== merged.cylinderSegments ||
      prev.sphereScale !== merged.sphereScale ||
      prev.cylinderScale !== merged.cylinderScale ||
      prev.defaultSurfaceOpacity !== merged.defaultSurfaceOpacity ||
      prev.extractAxis !== merged.extractAxis ||
      prev.maxLabelCount !== merged.maxLabelCount ||
      JSON.stringify(prev.material) !== JSON.stringify(merged.material);

    let needsRender = false;

    if (
      prev.transparentBackground !== merged.transparentBackground ||
      prev.background !== merged.background
    ) {
      this.scene.background = merged.transparentBackground
        ? null
        : new THREE.Color(merged.background);
      needsRender = true;
    }

    if (prev.selectionIndicator !== merged.selectionIndicator) {
      if (merged.selectionIndicator === 'screen-box') {
        const mountNode = this.getRendererMountNode();
        if (mountNode) {
          this.attachScreenSelectionLayer(mountNode);
        }
      } else {
        this.clearScreenSelectionIndicators();
        if (!this.outline) {
          this.configurePostProcessing();
        }
      }
      needsRender = true;
    }

    if (
      this.renderer instanceof WebGLRenderer &&
      (prev.maxPixelRatio !== merged.maxPixelRatio ||
        prev.adaptivePixelRatio !== merged.adaptivePixelRatio ||
        prev.maxRenderPixels !== merged.maxRenderPixels)
    ) {
      const { width, height } = this.getCachedMountBBox();
      if (this.syncRendererPixelRatio(this.renderer, width, height)) {
        this.renderer.setSize(width, height);
        this.restoreMainViewport(this.renderer, { width, height });
        needsRender = true;
      }
    }

    if (
      !deferRender &&
      !preserveCamera &&
      (prev.defaultZoom !== merged.defaultZoom || prev.zoomToFit2D !== merged.zoomToFit2D) &&
      this.currentRootObject &&
      !needsRebuild
    ) {
      this.setupCamera(this.currentRootObject);
      needsRender = true;
    }

    if (
      !deferRender &&
      prev.sphereScale !== merged.sphereScale &&
      this.highlightController?.isEnabled() &&
      !needsRebuild
    ) {
      this.syncHighlights();
      needsRender = true;
    }

    if (!deferRender && needsRender && !needsRebuild) {
      this.renderScene();
    }

    return needsRebuild;
  }

  public resetCamera() {
    if (this.destroyed || !this.scene || !this.currentRootObject) {
      return;
    }
    this.setupCamera(this.currentRootObject);
    this.renderScene();
  }

  updateInsetSettings(inletSize: number, inletPadding: number, axisView: ScenePosition) {
    this.inletPosition = axisView as ScenePosition;
    if (this.axis) {
      this.inset.updateViewportsize(inletSize, inletPadding);
    }
    // A hidden inset must still redraw the main viewport to clear the pixels
    // written by the previous inset render.
    this.renderScene();
  }

  private syncMountSizeFromRendererParent() {
    const mountNode = this.getRendererMountNode();
    if (!mountNode) {
      return null;
    }
    this.cacheMountBBox(mountNode);
    return this.getCachedMountBBox();
  }

  private syncLabelRendererLayout(size: SceneSize) {
    this.applyLabelRendererLayout(size.width, size.height);
  }

  private syncSvgRendererSize(size: SceneSize) {
    if (this.renderer instanceof SVGRenderer) {
      this.renderer.setSize(size.width, size.height);
    }
  }

  private syncMainViewport(renderer: WebGLRenderer, size: SceneSize) {
    renderer.setSize(size.width, size.height);
    this.restoreMainViewport(renderer, size);
    this.mainViewportConfigured = true;
  }

  private restoreMainViewport(renderer: WebGLRenderer, size: SceneSize) {
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, size.width, size.height);
    renderer.setViewport(0, 0, size.width, size.height);
  }

  private syncCameraAspect(size: SceneSize) {
    if (size.width <= 0 || size.height <= 0) {
      return;
    }
    applyOrthographicCameraAspect(
      this.camera,
      this.cameraBaseHalfExtent,
      size.width / size.height
    );
  }

  public resizeRendererToDisplaySize() {
    if (this.destroyed || !this.renderer?.domElement || !this.labelRenderer?.domElement) {
      return;
    }
    const canvas = this.renderer.domElement as HTMLCanvasElement;
    const size = this.syncMountSizeFromRendererParent();
    if (!size) {
      return;
    }
    this.syncLabelRendererLayout(size);
    this.syncSvgRendererSize(size);
    this.syncCameraAspect(size);
    const pixelRatioChanged =
      this.renderer instanceof WebGLRenderer
        ? this.syncRendererPixelRatio(this.renderer, size.width, size.height)
        : false;
    const cssSizeChanged = canvas.clientWidth !== size.width || canvas.clientHeight !== size.height;
    const pixelRatio = this.renderer instanceof WebGLRenderer ? this.renderer.getPixelRatio() : 1;
    const bufferWidth = Math.round(size.width * pixelRatio);
    const bufferHeight = Math.round(size.height * pixelRatio);
    const bufferSizeChanged = canvas.width !== bufferWidth || canvas.height !== bufferHeight;
    const sizeChanged = cssSizeChanged || bufferSizeChanged || pixelRatioChanged;
    if (this.renderer instanceof WebGLRenderer && (sizeChanged || !this.mainViewportConfigured)) {
      this.syncMainViewport(this.renderer, size);
    }
    if (sizeChanged) {
      this.renderScene();
    }
  }

  public isMainViewportConfigured() {
    return this.mainViewportConfigured;
  }

  public scheduleRender() {
    if (this.destroyed || !this.renderer || !this.camera || !this.scene) {
      return;
    }
    if (this.frameId !== undefined || this.pendingRenderFrameId !== undefined) {
      return;
    }
    this.pendingRenderFrameId = requestAnimationFrame(() => {
      this.pendingRenderFrameId = undefined;
      this.renderScene();
    });
  }

  private clearPendingRender() {
    if (this.pendingRenderFrameId !== undefined) {
      cancelAnimationFrame(this.pendingRenderFrameId);
      this.pendingRenderFrameId = undefined;
    }
  }

  public scheduleRendererResize() {
    if (this.destroyed || this.resizeFrameId !== undefined) {
      return;
    }

    this.resizeFrameId = requestAnimationFrame(() => {
      this.resizeFrameId = undefined;
      this.resizeRendererToDisplaySize();
    });
  }

  private resetSceneStateForReplacement(sceneName: string) {
    this.tooltipHelper.hideTooltipIfNeeded();
    this.animationHelper.reset();
    this.objectRegistry.reset();
    this.objectBuilder.resetLabelCount();
    this.highlightController?.clear();
    this.measurementController?.clear();
    this.threeUUIDTojsonObject = {};
    this.computeIdToThree = {};
    const outlinedObjectIds = this.selectionController.prepareForSceneReplacement();
    this.removeObjectByName(sceneName);
    return outlinedObjectIds;
  }

  private rebuildObjectNameIndex() {
    this.objectNameIndex.clear();
    this.scene.traverse((object) => {
      if (
        object.name &&
        object.name !== HIGHLIGHTS_GROUP_NAME &&
        object.name !== MEASUREMENTS_GROUP_NAME &&
        !this.objectNameIndex.has(object.name)
      ) {
        this.objectNameIndex.set(object.name, object);
      }
    });
  }

  private syncHighlights() {
    if (!this.highlightController) {
      return;
    }
    if (this.measurementController?.isEnabled()) {
      this.highlightController.clear();
      return;
    }
    this.highlightController.sync(this.currentHighlights, {
      threeUUIDToJsonObject: this.threeUUIDTojsonObject,
      computeIdToThree: this.computeIdToThree,
      objectNameIndex: this.objectNameIndex,
      sphereScale: this.settings.sphereScale
    });
    if (this.highlightController.shouldSuppressSelectionIndicator()) {
      this.clearScreenSelectionIndicators();
    }
  }

  public setHighlights(highlights?: SceneHighlightsProp) {
    if (this.destroyed || !this.scene) {
      return;
    }
    const wasEnabled = this.highlightController?.isEnabled() ?? false;
    this.currentHighlights = highlights;
    if (!wasEnabled && (highlights === undefined || highlights === false)) {
      return;
    }
    this.syncHighlights();
    this.renderScene();
  }

  public setMeasurement(
    measurement?: SceneMeasurementProp,
    onChange?: (snapshot: SceneMeasurementSnapshot) => void
  ) {
    if (this.destroyed || !this.scene || !this.measurementController) {
      return;
    }
    const wasEnabled = this.measurementController.isEnabled();
    const hoverCleared = this.tooltipHelper.hideTooltipIfNeeded();
    const changed = this.measurementController.configure(measurement, onChange);
    const isEnabled = this.measurementController.isEnabled();
    let needsRender = changed || hoverCleared;

    if (!wasEnabled && isEnabled) {
      const hadSelection = this.selectionController.hasSelection();
      if (this.selectionController.clearSelection()) {
        this.outlineDirty = true;
        needsRender = true;
      }
      if (hadSelection) {
        this.clickCallback([]);
      }
      if (this.settings.secondaryObjectView) {
        this.inset.showAxis();
      }
      this.clearScreenSelectionIndicators();
      if (this.highlightController?.isEnabled()) {
        this.highlightController.clear();
        needsRender = true;
      }
    } else if (wasEnabled && !isEnabled) {
      needsRender = true;
      if (this.currentHighlights !== undefined) {
        this.syncHighlights();
      }
    } else if (this.measurementController.shouldSuppressSelectionIndicator()) {
      this.clearScreenSelectionIndicators();
    }

    if (needsRender) {
      this.renderScene();
    }
  }

  public clearMeasurements() {
    if (this.destroyed || !this.measurementController) {
      return;
    }
    if (this.measurementController.clearMeasurements()) {
      this.renderScene();
    }
  }

  public removeMeasurement(id: string) {
    if (this.destroyed || !this.measurementController) {
      return;
    }
    if (this.measurementController.removeMeasurement(id)) {
      this.renderScene();
    }
  }

  public getMeasurementSnapshot(): SceneMeasurementSnapshot {
    return (
      this.measurementController?.getSnapshot() ?? {
        enabled: false,
        mode: 'distance',
        draftAtoms: [],
        measurements: []
      }
    );
  }

  private restorePreviousSelection(outlinedObjectIds: SelectionPersistence[]) {
    if (outlinedObjectIds.length === 0) {
      return;
    }

    this.selectionController.restoreSelectionByIds(outlinedObjectIds, {
      findThreeById: (id) => this.computeIdToThree[id],
      findJsonByUuid: (uuid) => this.threeUUIDTojsonObject[uuid]
    });

    if (this.selectionController.hasOutlineChildren()) {
      this.outlineDirty = true;
      this.refreshOutlineIfNeeded();
      if (this.settings.secondaryObjectView) {
        this.inset.showObject(this.selectionController.getOutlineChildren());
      }
    }
  }

  private renderBackgroundSnapshotIfNeeded() {
    if (!this.settings.renderDivBackground) {
      return;
    }

    const parent = this.renderer?.domElement?.parentElement;
    if (parent) {
      parent.style.backgroundSize = '100%';
      parent.style.backgroundRepeat = 'no-repeat';
      parent.style.backgroundPosition = 'center';
    }
    if (parent && this.renderer.domElement instanceof HTMLCanvasElement) {
      parent.style.backgroundImage = `url('${this.renderer.domElement.toDataURL('image/png')}')`;
    }
  }

  private syncInsetWithCurrentScene() {
    if (!this.inset || !this.axis || !this.axisJson) {
      return;
    }

    // Keep the axis used by the inset in sync even when a selection is restored.
    // Otherwise, clearing that restored selection later calls showAxis() with the
    // disposed axis object from the previous scene.
    this.inset.setAxis(this.axis, this.axisJson);

    if (!this.selectionController.hasOutlineChildren()) {
      this.inset.showAxis();
    }
  }

  private buildAnimationsForScene(objectIdsToAnimate: string[]) {
    objectIdsToAnimate.forEach((id) => {
      const three = this.computeIdToThree[id];
      const json: SceneJsonObject = this.threeUUIDTojsonObject[three.uuid];
      this.animationHelper.buildAnimationSupport(json, three);
    });
  }

  addToScene(
    sceneJson: SceneJsonObject,
    bypassRendering = false,
    options?: SceneUpdateOptions
  ): SceneUpdateResult {
    const preserveCamera = Boolean(options?.preserveCamera);
    const shouldTryIncremental = Boolean(
      options?.incremental && this.currentRootObject && this.currentSceneJson
    );

    if (shouldTryIncremental && this.currentRootObject && this.currentSceneJson) {
      const patch = reconcileSceneGraph({
        rootObject: this.currentRootObject,
        prevSceneJson: this.currentSceneJson,
        nextSceneJson: sceneJson as SceneJsonLike,
        extractAxis: this.settings.extractAxis,
        threeUUIDToJsonObject: this.threeUUIDTojsonObject,
        computeIdToThree: this.computeIdToThree,
        objectBuilder: this.objectBuilder,
        makeLeafObject: (objectJson, buildOptions) => this.makeObject(objectJson, buildOptions),
        updateLeafRegistration: (hostObject, prevJson, nextJson) =>
          this.objectRegistry.updateObject(hostObject, prevJson, nextJson),
        unregisterLeafObject: (hostObject) => this.objectRegistry.unregisterObject(hostObject)
      });

      if (patch.compatible) {
        this.currentSceneJson = sceneJson as SceneJsonLike;
        this.currentSceneRootName = this.currentRootObject.name || sceneJson.name || null;

        if (patch.topologyChanged) {
          this.rebuildObjectNameIndex();
        }

        if (patch.axisChanged) {
          if (this.axis) {
            disposeSceneHierarchy(this.axis);
          }
          this.axisJson = patch.axisJson;
          this.axis = (patch.axisJson ? this.buildNeutralAxis(patch.axisJson) : null) as Object3D;
          this.syncInsetWithCurrentScene();
        }

        if (patch.changed) {
          this.currentRootObject.updateMatrixWorld(true);
          if (patch.removedUuids.size > 0) {
            this.tooltipHelper.hideTooltipIfNeeded();
          }
          if (this.selectionController.hasSelection()) {
            this.selectionController.syncSelectionMetadata({
              findThreeById: (id) => this.computeIdToThree[id],
              findJsonByUuid: (uuid) => this.threeUUIDTojsonObject[uuid]
            });
            this.outlineDirty = true;
            if (this.settings.secondaryObjectView) {
              this.refreshOutlineIfNeeded();
              if (this.selectionController.hasOutlineChildren()) {
                this.inset.showObject(this.selectionController.getOutlineChildren());
              } else {
                this.inset.showAxis();
              }
            }
          }
          if (this.currentHighlights !== undefined) {
            this.syncHighlights();
          }
          this.measurementController?.setFocusContext({
            rootObject: this.currentRootObject,
            threeUUIDToJsonObject: this.threeUUIDTojsonObject
          });
        }

        if (!preserveCamera) {
          this.setupCamera(this.currentRootObject);
        }
        this.renderBackgroundSnapshotIfNeeded();
        if (!bypassRendering && (patch.changed || !preserveCamera)) {
          this.renderScene();
        }
        return { mode: 'patched', changed: patch.changed };
      }
    }

    const hadPreviousScene = Boolean(this.currentRootObject);
    // Replace the previous scene root even when the incoming scene has a different name.
    let outlinedObject: SelectionPersistence[] = [];
    const targetNameToReplace =
      (sceneJson.name && this.scene.getObjectByName(sceneJson.name) ? sceneJson.name : null) ??
      (this.currentSceneRootName && this.scene.getObjectByName(this.currentSceneRootName)
        ? this.currentSceneRootName
        : null);
    if (targetNameToReplace) {
      outlinedObject = this.resetSceneStateForReplacement(targetNameToReplace);
    }

    const {
      rootObject,
      objectIdsToAnimate,
      threeUUIDToJsonObject,
      computeIdToThree,
      axis,
      axisJson
    } = buildSceneGraph({
      sceneJson: sceneJson as SceneJsonLike,
      extractAxis: this.settings.extractAxis,
      makeLeafObject: (objectJson) => this.makeObject(objectJson)
    });
    this.currentSceneRootName = rootObject.name || sceneJson.name || null;
    this.currentRootObject = rootObject;
    this.currentSceneJson = sceneJson as SceneJsonLike;
    this.threeUUIDTojsonObject = threeUUIDToJsonObject;
    this.computeIdToThree = computeIdToThree;
    // 左下角坐标轴用固定比例重建：显示模式的原子/键缩放只应作用于晶体本身。
    this.axis = (axisJson
      ? this.buildNeutralAxis(axisJson)
      : null) as Object3D ?? (axis as Object3D);
    this.axisJson = axisJson;
    this.outlineDirty = true;

    // can cause memory leak
    //console.log('rootObject', rootObject, rootObject);
    this.scene.add(rootObject);
    this.rebuildObjectNameIndex();
    this.measurementController?.setFocusContext({
      rootObject: this.currentRootObject,
      threeUUIDToJsonObject: this.threeUUIDTojsonObject
    });
    if (!(preserveCamera && hadPreviousScene)) {
      this.setupCamera(rootObject);
    }
    this.restorePreviousSelection(outlinedObject);
    if (this.currentHighlights !== undefined) {
      this.syncHighlights();
    }
    this.renderBackgroundSnapshotIfNeeded();
    this.syncInsetWithCurrentScene();
    this.buildAnimationsForScene(objectIdsToAnimate);
    if (!bypassRendering) {
      this.renderScene();
    }
    return { mode: 'rebuilt', changed: true };
  }

  private setupCamera(rootObject: THREE.Object3D) {
    const { length } = calculateCameraFrame(rootObject, this.settings);
    this.cameraBaseHalfExtent = length / this.settings.defaultZoom;

    if (this.camera) {
      applyOrthographicCameraFrame(this.camera, this.scene, length, this.settings);
    } else {
      this.camera = createOrthographicCamera(length, this.settings.defaultZoom);
      applyOrthographicCameraFrame(this.camera, this.scene, length, this.settings);
    }
    this.syncCameraAspect(this.getCachedMountBBox());
    const controlsWithTarget = this.controls as (SceneControls & { target?: Vector3 }) | null;
    if (controlsWithTarget?.target instanceof Vector3) {
      controlsWithTarget.target.copy(this.scene.position);
    }
    if (this.controls) {
      this.controls.update();
    }
    this.emitCurrentCameraState();
  }

  private buildNeutralAxis(axisJson: SceneJsonLike): THREE.Object3D | null {
    const neutralSettings = {
      ...this.settings,
      sphereScale: 1,
      cylinderScale: 1,
    } as typeof this.settings;
    if (!this.neutralAxisBuilder) {
      this.neutralAxisBuilder = new ThreeBuilder(neutralSettings);
    } else {
      this.neutralAxisBuilder.updateSettings(neutralSettings);
    }
    const builder = this.neutralAxisBuilder;
    const { rootObject } = buildSceneGraph({
      sceneJson: axisJson,
      extractAxis: false,
      makeLeafObject: (objectJson) =>
        builder.makeObject(objectJson, new THREE.Object3D()),
    });
    return rootObject;
  }

  makeObject(
    object_json: SceneJsonLike,
    options?: { instancedHeadroom?: boolean }
  ): THREE.Object3D {
    const obj = new THREE.Object3D();
    this.objectRegistry.registerObject(obj, object_json);
    return this.objectBuilder.makeObject(object_json, obj, options);
  }

  start() {
    if (this.destroyed) {
      return;
    }
    if (!this.frameId) {
      this.frameId = requestAnimationFrame(() => this.animate());
    } else {
      console.warn('Trying to start animation, but it seems an animation loop is already running');
    }
  }

  stop() {
    if (this.frameId != null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = undefined;
    }
  }

  animate() {
    if (this.destroyed) {
      return;
    }
    this.animationHelper.animate();

    //this.controls.update();
    if (this.controls) {
      this.controls.update();
    }
    this.refreshOutlineIfNeeded();
    this.renderScene();

    this.frameId = window.requestAnimationFrame(() => this.animate());
  }

  renderScene() {
    this.clearPendingRender();
    if (this.destroyed || !this.renderer || !this.camera || !this.scene) {
      return;
    }
    this.refreshOutlineIfNeeded();
    if (this.renderer instanceof WebGLRenderer) {
      this.renderer.clear();
    }

    this.renderer.render(this.scene, this.camera);

    if (
      this.outline &&
      this.outlineScene.children.length > 0 &&
      !this.highlightController?.shouldSuppressSelectionIndicator() &&
      !this.measurementController?.shouldSuppressSelectionIndicator()
    ) {
      this.outline.renderOutline(this.outlineScene, this.camera);
    }
    this.labelRenderer.render(this.scene, this.camera);
    this.clampActiveTooltipToViewport();

    if (this.renderer instanceof WebGLRenderer) {
      (this.renderer as any).clearDepth();
    }

    // debug view
    if (this.debugHelper) {
      this.debugHelper.render();
    }

    //TODO(chab) make a dedicated rendering for SVG
    this.renderInlet();
    this.updateScreenSelectionIndicators();
  }

  private clampActiveTooltipToViewport() {
    if (!this.tooltipHelper.isVisible() || !this.camera) {
      return;
    }
    const { width, height } = this.getCachedMountBBox();
    if (width <= 0 || height <= 0) {
      return;
    }
    const element = this.tooltipHelper.tooltip.element as HTMLElement | undefined;
    if (!element) {
      return;
    }
    scratchProjectedPoint.copy(this.tooltipHelper.tooltip.position).project(this.camera);
    if (
      !Number.isFinite(scratchProjectedPoint.x) ||
      !Number.isFinite(scratchProjectedPoint.y)
    ) {
      return;
    }

    const screenX = ((scratchProjectedPoint.x + 1) / 2) * width;
    const screenY = ((1 - scratchProjectedPoint.y) / 2) * height;
    const tipWidth = element.offsetWidth || 0;
    const tipHeight = element.offsetHeight || 0;
    const halfW = tipWidth / 2;
    const halfH = tipHeight / 2;
    const margin = 8;
    const verticalOffset = 14;

    const minX = Math.min(width / 2, margin + halfW);
    const maxX = Math.max(width / 2, width - margin - halfW);
    const clampedX = Math.min(maxX, Math.max(minX, screenX));

    // Place tooltip cleanly above the hovered atom; flip below if near the top edge.
    const preferredY = screenY - halfH - verticalOffset;
    const flippedY = screenY + halfH + verticalOffset;
    const rawY = preferredY >= margin + halfH ? preferredY : flippedY;
    const minY = Math.min(height / 2, margin + halfH);
    const maxY = Math.max(height / 2, height - margin - halfH);
    const clampedY = Math.min(maxY, Math.max(minY, rawY));

    element.style.transform = `translate(-50%, -50%) translate(${clampedX}px, ${clampedY}px)`;
  }

  private renderInlet() {
    if (!this.inset || this.inletPosition === ScenePosition.HIDDEN) {
      return;
    }
    if (this.renderer instanceof WebGLRenderer) {
      this.inset.render(this.renderer, this.getInletOrigin(this.inletPosition));
      this.restoreMainViewport(this.renderer, this.getCachedMountBBox());
    }
  }

  toggleVisibility(namesToVisibility: VisibilityMap) {
    if (this.destroyed || !this.scene) {
      return;
    }

    if (!namesToVisibility || Object.keys(namesToVisibility).length === 0) {
      return;
    }

    let visibilityChanged = false;
    Object.keys(namesToVisibility).forEach((objName) => {
      const obj = this.objectNameIndex.get(objName);
      const nextVisible = Boolean(namesToVisibility[objName]);
      if (obj && obj.visible !== nextVisible) {
        obj.visible = nextVisible;
        visibilityChanged = true;
      }
    });
    if (!visibilityChanged) {
      return;
    }
    if (this.selectionController.removeInvisibleSelections((id) => this.computeIdToThree[id])) {
      this.outlineDirty = true;
    }
    if (this.highlightController?.isEnabled()) {
      this.syncHighlights();
    }
    this.renderScene();
  }

  public enableDebug(debugEnabled: boolean, node: Element) {
    if (!debugEnabled) {
      this.debugLoadRequestId += 1;
      this.destroyDebugHelper();
      return;
    }

    if (!this.debugHelper) {
      this.debugDOMElement = node;
      void this.loadDebugHelper(node);
    }
  }

  public removeListener() {
    this.removeEventListeners();
  }

  private removeEventListeners() {
    const domElement = this.renderer?.domElement;
    window.removeEventListener('resize', this.windowListener, false);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener, false);
    }
    if (domElement && this.interactionController) {
      domElement.removeEventListener('pointerdown', this.interactionController.pointerDownListener);
      domElement.removeEventListener('pointerup', this.interactionController.pointerUpListener);
      domElement.removeEventListener(
        'pointercancel',
        this.interactionController.pointerCancelListener
      );
      domElement.removeEventListener('mousemove', this.interactionController.mouseMoveListener);
      domElement.removeEventListener('mouseleave', this.interactionController.mouseLeaveListener);
      domElement.removeEventListener('click', this.interactionController.clickListener);
      domElement.removeEventListener('contextmenu', this.interactionController.contextMenuListener);
    }
  }

  private clearPendingControlInit() {
    if (this.controlsInitTimer != null) {
      clearTimeout(this.controlsInitTimer);
      this.controlsInitTimer = null;
    }
  }

  private clearPendingAnimationStyleTimer() {
    if (this.animationStyleTimer != null) {
      clearTimeout(this.animationStyleTimer);
      this.animationStyleTimer = null;
    }
  }

  private clearPendingResize() {
    if (this.resizeFrameId !== undefined) {
      cancelAnimationFrame(this.resizeFrameId);
      this.resizeFrameId = undefined;
    }
  }

  private destroyDebugHelper() {
    this.debugHelper?.onDestroy();
    this.debugHelper = null;
  }

  private destroyControllers() {
    this.destroyDebugHelper();
    this.inset?.onDestroy();
    this.selectionController.destroy();
    this.highlightController?.destroy();
    this.measurementController?.destroy();
    this.interactionController?.dispose();
    this.interactionController = null;
    this.controlsController?.dispose();
    this.controlsController = null;
    this.controls = null;
  }

  private removeDomNode(node?: Element | null) {
    node?.parentElement?.removeChild(node);
  }

  private removeDomRenderers() {
    this.removeDomNode(this.labelRenderer?.domElement);
    this.removeDomNode(this.renderer?.domElement);
  }

  private removeScreenSelectionLayer() {
    this.clearScreenSelectionIndicators();
    this.removeDomNode(this.screenSelectionLayer);
    this.screenSelectionLayer = null;
  }

  private disposeRendererResources() {
    if (this.renderer instanceof THREE.WebGLRenderer) {
      this.renderer.forceContextLoss();
      this.renderer.dispose();
    }
  }

  // call this when the parent component is destroyed
  public onDestroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.debugLoadRequestId += 1;
    this.pausedByVisibility = false;
    this.currentSceneRootName = null;
    this.currentRootObject = null;
    this.currentSceneJson = null;
    this.clearPendingControlInit();
    this.clearPendingAnimationStyleTimer();
    this.clearPendingResize();
    this.clearPendingRender();
    this.computeIdToThree = {};
    this.threeUUIDTojsonObject = {};
    this.objectNameIndex.clear();
    this.stop();
    this.removeEventListeners();
    this.destroyControllers();
    disposeSceneHierarchy(this.scene);
    this.objectBuilder.dispose();
    this.neutralAxisBuilder?.dispose();
    this.neutralAxisBuilder = null;
    this.removeScreenSelectionLayer();
    this.removeDomRenderers();
    this.disposeRendererResources();
  }

  removeObjectByName(name: string) {
    if (this.destroyed || !this.scene) {
      return;
    }
    const object = this.objectNameIndex.get(name) ?? this.scene.getObjectByName(name);
    if (!object) {
      return;
    }

    this.scene.remove(object);
    disposeSceneHierarchy(object);
    this.rebuildObjectNameIndex();
  }

  private async loadDebugHelper(node: Element) {
    const requestId = ++this.debugLoadRequestId;
    const { createDebugController } = await import('./debug-helper');
    if (this.destroyed || requestId !== this.debugLoadRequestId) {
      return;
    }
    this.debugHelper?.onDestroy();
    this.debugHelper = createDebugController(
      node,
      this.scene,
      this.camera,
      this.settings,
      this.objectBuilder,
      this.inset.helper
    );
    this.debugHelper.render();
  }

  private getInletOrigin(pos: ScenePosition): [number, number] {
    switch (pos) {
      case ScenePosition.SW: {
        return [this.inset.getPadding(), this.inset.getPadding()];
      }
      case ScenePosition.SE: {
        return [
          this.cachedMountNodeSize.width - this.inset.getPadding() - this.inset.getSize(),
          this.inset.getPadding()
        ];
      }
      case ScenePosition.NW: {
        return [
          0 + this.inset.getPadding(),
          this.cachedMountNodeSize.height - this.inset.getPadding() - this.inset.getSize()
        ];
      }
      case ScenePosition.NE: {
        return [
          this.cachedMountNodeSize.width - this.inset.getPadding() - this.inset.getSize(),
          this.cachedMountNodeSize.height - this.inset.getPadding() - this.inset.getSize()
        ];
      }
      default:
        return [this.inset.getPadding(), this.inset.getPadding()];
    }
  }

  private configurePostProcessing() {
    if (this.settings.renderer === Renderer.SVG) {
      console.warn('No post processing pass for SVG');
      return;
    }
    if (this.settings.selectionIndicator === 'screen-box') {
      return;
    }
    //TODO(chab) look at three.js to implement the texture
    const outline = new OutlineEffect(this.renderer as WebGLRenderer, {
      defaultThickness: 0.01,
      defaultColor: Scene.SELECTION_OUTLINE_COLOR,
      defaultAlpha: 1.0,
      defaultKeepAlive: true // keeps outline material in cache even if material is removed from scene
    });
    this.outline = outline;
  }

  public findObjectByUUID(uuid: string) {
    const threeObject = this.scene.getObjectByProperty('uuid', uuid);
    const jsonObject = this.threeUUIDTojsonObject[uuid];
    return {
      threeObject,
      jsonObject
    };
  }

  refreshOutline() {
    if (this.destroyed || !this.scene) {
      return;
    }
    this.selectionController.refreshOutline((id) => this.computeIdToThree[id]);
    this.outlineDirty = false;
  }

  private refreshOutlineIfNeeded() {
    if (!this.outlineDirty) {
      return;
    }

    this.refreshOutline();
  }

  updateTime(time: number) {
    if (this.destroyed) {
      return;
    }
    this.animationHelper.updateTime(time);
    if (this.selectionController.hasSelection()) {
      this.outlineDirty = true;
    }
    this.renderScene();
  }
}
