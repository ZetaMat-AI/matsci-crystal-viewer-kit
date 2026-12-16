import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { ThreePosition } from './constants';

export const MEASUREMENTS_GROUP_NAME = '__mcv_measurements__';

export type SceneMeasurementMode = 'distance' | 'angle' | 'dihedral';
export type SceneMeasurementKind = 'distance' | 'angle' | 'dihedral';

export interface SceneMeasurementAtom {
  /** Unique identifier for the picked atom sphere instance within the active scene. */
  id: string;
  /** World-space 3D center of the picked atom sphere (in Å). */
  position: ThreePosition;
  /** Effective rendered radius of the picked atom sphere. */
  radius: number;
  /** Rendered atom color (hex string) used for opaque foreground rendering during focus dimming. */
  color?: string;
  /** Element symbol when available (e.g. 'Mo', 'S'). */
  element?: string;
  /** Human-readable atom label (e.g. 'Mo #1'). */
  label: string;
  /** Optional 0-based crystallographic site index when metadata provides it. */
  siteIndex?: number;
}

export interface SceneMeasurementItem {
  id: string;
  kind: SceneMeasurementKind;
  atoms: readonly SceneMeasurementAtom[];
  /** Distance in Å or angle/dihedral in degrees. */
  value: number;
  unit: 'Å' | '°';
  formattedValue: string;
}

export interface SceneMeasurementStyle {
  /** Accent color for distance lines and badges. @default '#0284c7' */
  distanceColor?: string;
  /** Accent color for bond-angle lines, arcs, and badges. @default '#7c3aed' */
  angleColor?: string;
  /** Accent color for dihedral lines, planes, and badges. @default '#d97706' */
  dihedralColor?: string;
  /** Accent color for in-progress picked atom markers. @default '#0284c7' */
  draftColor?: string;
  /** Decimal precision for distances in Å. @default 2 */
  distancePrecision?: number;
  /** Decimal precision for angles and dihedrals in degrees. @default 1 */
  anglePrecision?: number;
  /** Render floating 3D CSS2D labels directly on the canvas. @default true */
  showLabels?: boolean;
}

export interface SceneMeasurementConfig {
  /**
   * Explicitly enable or disable interactive atom measurement mode.
   * When omitted on a config object, measurement mode is enabled (`true`).
   * @default true
   */
  enabled?: boolean;
  /**
   * Measurement mode:
   * - `'distance'`: pick 2 atoms → bond length (Å)
   * - `'angle'`: pick 3 atoms (A–B–C) → bond angle ∠ABC (°)
   * - `'dihedral'`: pick 4 atoms (A–B–C–D) → torsion angle (°)
   * @default 'distance'
   */
  mode?: SceneMeasurementMode;
  /**
   * Keep multiple completed measurements on canvas simultaneously.
   * When `false` (default), starting a new pick or switching modes automatically replaces the previous measurement.
   * @default false
   */
  keepMultiple?: boolean;
  /**
   * Softly dim surrounding unselected atoms/bonds and hide distracting polyhedra faces
   * once a measurement is completed (2/3/4 atoms formed), while keeping picked atoms opaque.
   * - `boolean`: explicitly enable (`0.22` opacity) or disable dimming.
   * - `number`: enable dimming with a custom background opacity in `[0.05, 0.8]`.
   * - `undefined`: automatically enabled when `keepMultiple` is `false`, disabled when `keepMultiple` is `true`.
   */
  dimUnselected?: boolean | number;
  /**
   * Suppress the built-in selection indicator (`outline` / `screen-box`)
   * while measurement mode is active.
   * @default true
   */
  suppressSelectionIndicator?: boolean;
  /** Optional visual styling and formatting precision overrides. */
  style?: SceneMeasurementStyle;
}

/**
 * Opt-in interactive bond-length / bond-angle / dihedral measurement prop for `CrystalToolkitScene`.
 */
export type SceneMeasurementProp = boolean | SceneMeasurementConfig;

export interface SceneMeasurementSnapshot {
  enabled: boolean;
  mode: SceneMeasurementMode;
  draftAtoms: readonly SceneMeasurementAtom[];
  measurements: readonly SceneMeasurementItem[];
}

export interface MeasurementFocusContext {
  rootObject: THREE.Object3D | null;
  threeUUIDToJsonObject: Record<string, Record<string, any>>;
}

export interface MeasurementController {
  isEnabled(): boolean;
  isDimmingActive(): boolean;
  shouldSuppressSelectionIndicator(): boolean;
  getGroup(): THREE.Group;
  getSnapshot(): SceneMeasurementSnapshot;
  setFocusContext(context: MeasurementFocusContext): void;
  configure(
    config: SceneMeasurementProp | undefined,
    onChange?: (snapshot: SceneMeasurementSnapshot) => void
  ): boolean;
  pickAtom(atom: SceneMeasurementAtom): boolean;
  clearDraft(): boolean;
  removeMeasurement(id: string): boolean;
  clearMeasurements(): boolean;
  clear(): void;
  destroy(): void;
}

interface ResolvedMeasurementStyle {
  distanceColor: string;
  angleColor: string;
  dihedralColor: string;
  draftColor: string;
  distancePrecision: number;
  anglePrecision: number;
  showLabels: boolean;
}

interface NormalizedMeasurementConfig {
  enabled: boolean;
  mode: SceneMeasurementMode;
  keepMultiple: boolean;
  dimUnselected: boolean;
  dimOpacity: number;
  suppressSelectionIndicator: boolean;
  style: ResolvedMeasurementStyle;
}

const DEFAULT_DIM_OPACITY = 0.22;

const DEFAULT_STYLE: ResolvedMeasurementStyle = {
  distanceColor: '#0284c7',
  angleColor: '#7c3aed',
  dihedralColor: '#d97706',
  draftColor: '#0284c7',
  distancePrecision: 2,
  anglePrecision: 1,
  showLabels: true
};

const RAD_TO_DEG = 180 / Math.PI;
const EPSILON = 1e-8;
const ARC_SEGMENTS = 24;
const HALO_INNER_MULTIPLIER = 1.1;
const HALO_OUTER_MULTIPLIER = 1.26;
const DEFAULT_MARKER_RADIUS = 0.55;
const ROD_RADIUS = 0.042;
const ARC_TUBE_RADIUS = 0.032;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function clampPrecision(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(6, Math.round(value)));
}

function resolveStyle(style?: SceneMeasurementStyle): ResolvedMeasurementStyle {
  return {
    distanceColor: style?.distanceColor ?? DEFAULT_STYLE.distanceColor,
    angleColor: style?.angleColor ?? DEFAULT_STYLE.angleColor,
    dihedralColor: style?.dihedralColor ?? DEFAULT_STYLE.dihedralColor,
    draftColor: style?.draftColor ?? DEFAULT_STYLE.draftColor,
    distancePrecision: clampPrecision(style?.distancePrecision, DEFAULT_STYLE.distancePrecision),
    anglePrecision: clampPrecision(style?.anglePrecision, DEFAULT_STYLE.anglePrecision),
    showLabels: style?.showLabels ?? DEFAULT_STYLE.showLabels
  };
}

function resolveDimming(
  dimUnselected: boolean | number | undefined,
  keepMultiple: boolean
): { dimUnselected: boolean; dimOpacity: number } {
  if (typeof dimUnselected === 'number' && Number.isFinite(dimUnselected)) {
    return {
      dimUnselected: true,
      dimOpacity: Math.max(0.05, Math.min(0.8, dimUnselected))
    };
  }
  if (typeof dimUnselected === 'boolean') {
    return { dimUnselected, dimOpacity: DEFAULT_DIM_OPACITY };
  }
  return { dimUnselected: !keepMultiple, dimOpacity: DEFAULT_DIM_OPACITY };
}

function normalizeConfig(config: SceneMeasurementProp | undefined): NormalizedMeasurementConfig {
  if (!config) {
    return {
      enabled: false,
      mode: 'distance',
      keepMultiple: false,
      dimUnselected: false,
      dimOpacity: DEFAULT_DIM_OPACITY,
      suppressSelectionIndicator: false,
      style: DEFAULT_STYLE
    };
  }
  if (config === true) {
    return {
      enabled: true,
      mode: 'distance',
      keepMultiple: false,
      dimUnselected: true,
      dimOpacity: DEFAULT_DIM_OPACITY,
      suppressSelectionIndicator: true,
      style: DEFAULT_STYLE
    };
  }
  const enabled = config.enabled ?? true;
  const keepMultiple = config.keepMultiple ?? false;
  const { dimUnselected, dimOpacity } = resolveDimming(config.dimUnselected, keepMultiple);
  return {
    enabled,
    mode: config.mode ?? 'distance',
    keepMultiple,
    dimUnselected,
    dimOpacity,
    suppressSelectionIndicator: enabled && (config.suppressSelectionIndicator ?? true),
    style: resolveStyle(config.style)
  };
}

function toVec3(position: ThreePosition): THREE.Vector3 {
  return new THREE.Vector3(position[0], position[1], position[2]);
}

/** Euclidean bond length / distance between two 3D points (in Å). */
export function computeDistance(a: ThreePosition, b: ThreePosition): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** Bond angle ∠ABC in degrees within [0, 180], with vertex at `b`. */
export function computeBondAngle(a: ThreePosition, b: ThreePosition, c: ThreePosition): number {
  const ba = toVec3(a).sub(toVec3(b));
  const bc = toVec3(c).sub(toVec3(b));
  const lenA = ba.length();
  const lenC = bc.length();
  if (lenA < EPSILON || lenC < EPSILON) {
    return 0;
  }
  const cosTheta = THREE.MathUtils.clamp(ba.dot(bc) / (lenA * lenC), -1, 1);
  return Math.acos(cosTheta) * RAD_TO_DEG;
}

/** Signed dihedral / torsion angle A–B–C–D in degrees within (-180, 180]. */
export function computeDihedralAngle(
  a: ThreePosition,
  b: ThreePosition,
  c: ThreePosition,
  d: ThreePosition
): number {
  const va = toVec3(a);
  const vb = toVec3(b);
  const vc = toVec3(c);
  const vd = toVec3(d);

  const b1 = vb.clone().sub(va);
  const b2 = vc.clone().sub(vb);
  const b3 = vd.clone().sub(vc);

  const b2Len = b2.length();
  if (b1.length() < EPSILON || b2Len < EPSILON || b3.length() < EPSILON) {
    return 0;
  }

  const n1 = new THREE.Vector3().crossVectors(b1, b2);
  const n2 = new THREE.Vector3().crossVectors(b2, b3);
  if (n1.length() < EPSILON || n2.length() < EPSILON) {
    return 0;
  }
  n1.normalize();
  n2.normalize();

  const b2Unit = b2.clone().divideScalar(b2Len);
  const m1 = new THREE.Vector3().crossVectors(n1, b2Unit);
  const x = n1.dot(n2);
  const y = m1.dot(n2);
  return Math.atan2(y, x) * RAD_TO_DEG;
}

/** Build 3D points along the interior arc of angle ∠ABC plus a label anchor position. */
export function buildAngleArcGeometryData(
  a: ThreePosition,
  b: ThreePosition,
  c: ThreePosition,
  segments = ARC_SEGMENTS
): { arcPoints: THREE.Vector3[]; labelPosition: THREE.Vector3 } {
  const va = toVec3(a);
  const vb = toVec3(b);
  const vc = toVec3(c);

  const u = va.clone().sub(vb);
  const v = vc.clone().sub(vb);
  const lenU = u.length();
  const lenV = v.length();
  if (lenU < EPSILON || lenV < EPSILON) {
    return { arcPoints: [vb.clone()], labelPosition: vb.clone() };
  }

  u.divideScalar(lenU);
  v.divideScalar(lenV);

  const arcRadius = Math.max(0.25, Math.min(0.85, Math.min(lenU, lenV) * 0.36));
  const cosTheta = THREE.MathUtils.clamp(u.dot(v), -1, 1);
  const theta = Math.acos(cosTheta);

  // Build an orthonormal tangent vector `w` in the plane of u and v.
  const w = v.clone().addScaledVector(u, -cosTheta);
  if (w.length() < EPSILON) {
    // Collinear vectors (0° or 180°): pick an arbitrary perpendicular axis.
    const fallback = Math.abs(u.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    w.crossVectors(u, fallback).normalize();
  } else {
    w.normalize();
  }

  const arcPoints: THREE.Vector3[] = [];
  for (let step = 0; step <= segments; step += 1) {
    const t = (step / segments) * theta;
    const dir = u
      .clone()
      .multiplyScalar(Math.cos(t))
      .addScaledVector(w, Math.sin(t));
    arcPoints.push(vb.clone().addScaledVector(dir, arcRadius));
  }

  const half = theta / 2;
  const bisector = u
    .clone()
    .multiplyScalar(Math.cos(half))
    .addScaledVector(w, Math.sin(half));
  const labelPosition = vb.clone().addScaledVector(bisector, arcRadius * 1.45);
  return { arcPoints, labelPosition };
}

function formatMeasurement(
  kind: SceneMeasurementKind,
  value: number,
  style: ResolvedMeasurementStyle
): { unit: 'Å' | '°'; formattedValue: string } {
  if (kind === 'distance') {
    return {
      unit: 'Å',
      formattedValue: `${value.toFixed(style.distancePrecision)} Å`
    };
  }
  return {
    unit: '°',
    formattedValue: `${value.toFixed(style.anglePrecision)}°`
  };
}

function createMeasurementItem(
  id: string,
  kind: SceneMeasurementKind,
  atoms: readonly SceneMeasurementAtom[],
  style: ResolvedMeasurementStyle
): SceneMeasurementItem {
  let value = 0;
  if (kind === 'distance' && atoms.length >= 2) {
    value = computeDistance(atoms[0].position, atoms[1].position);
  } else if (kind === 'angle' && atoms.length >= 3) {
    value = computeBondAngle(atoms[0].position, atoms[1].position, atoms[2].position);
  } else if (kind === 'dihedral' && atoms.length >= 4) {
    value = computeDihedralAngle(
      atoms[0].position,
      atoms[1].position,
      atoms[2].position,
      atoms[3].position
    );
  }
  const { unit, formattedValue } = formatMeasurement(kind, value, style);
  return {
    id,
    kind,
    atoms: atoms.slice(),
    value,
    unit,
    formattedValue
  };
}

function requiredAtomCount(mode: SceneMeasurementMode): number {
  switch (mode) {
    case 'distance':
      return 2;
    case 'angle':
      return 3;
    case 'dihedral':
      return 4;
  }
}

function disposeObjectTree(group: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  group.traverse((child) => {
    const anyChild = child as any;
    if (anyChild.isCSS2DObject && anyChild.element instanceof HTMLElement) {
      anyChild.element.remove();
    }
    if (anyChild.geometry && typeof anyChild.geometry.dispose === 'function') {
      geometries.add(anyChild.geometry);
    }
    if (Array.isArray(anyChild.material)) {
      anyChild.material.forEach((mat: THREE.Material) => materials.add(mat));
    } else if (anyChild.material && typeof anyChild.material.dispose === 'function') {
      materials.add(anyChild.material);
    }
  });

  group.clear();
  geometries.forEach((geo) => geo.dispose());
  materials.forEach((mat) => mat.dispose());
}

function createMeasurementRod(
  start: THREE.Vector3,
  end: THREE.Vector3,
  color: string,
  dashed = true
): THREE.Object3D {
  const delta = end.clone().sub(start);
  const totalLength = delta.length();
  if (totalLength < EPSILON) {
    return new THREE.Group();
  }
  const direction = delta.divideScalar(totalLength);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, direction);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    depthTest: false
  });

  if (!dashed) {
    const geometry = new THREE.CylinderGeometry(ROD_RADIUS, ROD_RADIUS, totalLength, 10, 1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.copy(quaternion);
    mesh.renderOrder = 10;
    return mesh;
  }

  const rodGroup = new THREE.Group();
  const dashLength = 0.22;
  const gapLength = 0.14;
  const stride = dashLength + gapLength;
  const segmentCount = Math.max(1, Math.floor((totalLength + gapLength) / stride));
  const actualDash = Math.min(dashLength, totalLength / segmentCount);
  const geometry = new THREE.CylinderGeometry(ROD_RADIUS, ROD_RADIUS, actualDash, 10, 1);

  for (let index = 0; index < segmentCount; index += 1) {
    const offset = index * stride + actualDash * 0.5;
    if (offset > totalLength) {
      break;
    }
    const dashMesh = new THREE.Mesh(geometry, material);
    dashMesh.position.copy(start).addScaledVector(direction, offset);
    dashMesh.quaternion.copy(quaternion);
    dashMesh.renderOrder = 10;
    rodGroup.add(dashMesh);
  }
  return rodGroup;
}

function createMeasurementPolyline(
  points: THREE.Vector3[],
  color: string,
  dashed = true
): THREE.Object3D {
  const polylineGroup = new THREE.Group();
  for (let index = 0; index < points.length - 1; index += 1) {
    polylineGroup.add(createMeasurementRod(points[index], points[index + 1], color, dashed));
  }
  return polylineGroup;
}

function createAngleArcTube(arcPoints: THREE.Vector3[], color: string): THREE.Object3D | null {
  if (arcPoints.length < 2) {
    return null;
  }
  const curve = new THREE.CatmullRomCurve3(arcPoints);
  const geometry = new THREE.TubeGeometry(curve, Math.max(12, arcPoints.length), ARC_TUBE_RADIUS, 8, false);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    depthTest: false
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 10;
  return mesh;
}

function createPickMarker(
  atom: SceneMeasurementAtom,
  color: string,
  renderOpaqueForegroundSphere = false
): THREE.Group {
  const baseRadius = Math.max(0.2, atom.radius || DEFAULT_MARKER_RADIUS);
  const markerGroup = new THREE.Group();
  markerGroup.position.set(atom.position[0], atom.position[1], atom.position[2]);

  // Crisp 2-layer BackSide silhouette rim:
  // outer colored contour + thin inner white separator so the selected atom pops cleanly on any color.
  const sphereGeometry = new THREE.SphereGeometry(1, 28, 20);

  if (renderOpaqueForegroundSphere) {
    const foregroundMaterial = new THREE.MeshStandardMaterial({
      color: atom.color ?? '#64748b',
      roughness: 0.42,
      metalness: 0.08
    });
    const foregroundSphere = new THREE.Mesh(sphereGeometry, foregroundMaterial);
    foregroundSphere.scale.setScalar(baseRadius);
    foregroundSphere.renderOrder = 1;
    markerGroup.add(foregroundSphere);
  }

  const outerMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    side: THREE.BackSide
  });
  const outerHalo = new THREE.Mesh(sphereGeometry, outerMaterial);
  outerHalo.scale.setScalar(baseRadius * HALO_OUTER_MULTIPLIER);
  outerHalo.renderOrder = 2;

  const innerMaterial = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.BackSide
  });
  const innerSeparator = new THREE.Mesh(sphereGeometry, innerMaterial);
  innerSeparator.scale.setScalar(baseRadius * HALO_INNER_MULTIPLIER);
  innerSeparator.renderOrder = 3;

  markerGroup.add(outerHalo, innerSeparator);
  return markerGroup;
}

function createAngleSectorMesh(
  vertex: THREE.Vector3,
  arcPoints: THREE.Vector3[],
  color: string
): THREE.Mesh | null {
  if (arcPoints.length < 2) {
    return null;
  }
  const positions: number[] = [];
  for (let index = 0; index < arcPoints.length - 1; index += 1) {
    const p1 = arcPoints[index];
    const p2 = arcPoints[index + 1];
    positions.push(
      vertex.x,
      vertex.y,
      vertex.z,
      p1.x,
      p1.y,
      p1.z,
      p2.x,
      p2.y,
      p2.z
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 8;
  return mesh;
}

function createDihedralPlaneMesh(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  color: string
): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z],
      3
    )
  );
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 8;
  return mesh;
}

function createMeasurementLabel(
  text: string,
  position: THREE.Vector3,
  kind: SceneMeasurementKind | 'draft',
  color: string
): CSS2DObject | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const element = document.createElement('div');
  element.className = `mcv-measurement-label mcv-measurement-label--${kind}`;
  element.style.setProperty('--mcv-measurement-accent', color);
  element.textContent = text;
  const labelObject = new CSS2DObject(element);
  labelObject.position.copy(position);
  labelObject.renderOrder = 12;
  return labelObject;
}

function isSurfaceLikeObject(
  object: THREE.Object3D,
  threeUUIDToJsonObject: Record<string, Record<string, any>>
): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    const json = threeUUIDToJsonObject[current.uuid];
    if (json) {
      return json.type === 'surface' || json.type === 'convex';
    }
    current = current.parent;
  }
  return false;
}

function cloneDimmedMaterial(material: THREE.Material, opacity: number): THREE.Material {
  const cloned = material.clone();
  cloned.transparent = true;
  cloned.opacity = Math.min(cloned.opacity, opacity);
  cloned.depthWrite = false;
  cloned.needsUpdate = true;
  return cloned;
}

export type CreateMeasurementControllerOptions = {
  /**
   * Invoked immediately before dimming swaps or restores scene materials so
   * transient hover tints (on Mesh materials or InstancedMesh instanceColor)
   * are cleared before original materials are captured or restored.
   */
  onBeforeDimChange?: () => void;
};

export function createMeasurementController(
  rootScene: THREE.Scene,
  options?: CreateMeasurementControllerOptions
): MeasurementController {
  const group = new THREE.Group();
  group.name = MEASUREMENTS_GROUP_NAME;
  group.visible = false;
  rootScene.add(group);

  let config: NormalizedMeasurementConfig = normalizeConfig(undefined);
  let onChangeCallback: ((snapshot: SceneMeasurementSnapshot) => void) | undefined;
  let draftAtoms: SceneMeasurementAtom[] = [];
  let measurements: SceneMeasurementItem[] = [];
  let nextMeasurementId = 1;
  let focusContext: MeasurementFocusContext = { rootObject: null, threeUUIDToJsonObject: {} };

  const dimmedMaterials = new Map<
    THREE.Object3D & { material: THREE.Material | THREE.Material[] },
    { original: THREE.Material | THREE.Material[]; cloned: THREE.Material[] }
  >();
  const hiddenSurfaces = new Map<THREE.Object3D, boolean>();
  let appliedDimOpacity: number | null = null;

  const restoreBackgroundDimming = () => {
    if (dimmedMaterials.size > 0 || hiddenSurfaces.size > 0 || appliedDimOpacity !== null) {
      options?.onBeforeDimChange?.();
    }
    dimmedMaterials.forEach(({ original, cloned }, obj) => {
      obj.material = original;
      cloned.forEach((mat) => mat.dispose());
    });
    dimmedMaterials.clear();

    hiddenSurfaces.forEach((wasVisible, obj) => {
      obj.visible = wasVisible;
    });
    hiddenSurfaces.clear();
    appliedDimOpacity = null;
  };

  const shouldDimBackground = () =>
    config.enabled &&
    config.dimUnselected &&
    measurements.length > 0 &&
    draftAtoms.length === 0;

  const syncBackgroundDimming = () => {
    const dimActive = shouldDimBackground();
    const rootObject = focusContext.rootObject;
    if (!dimActive || !rootObject) {
      if (appliedDimOpacity !== null) {
        restoreBackgroundDimming();
      }
      return;
    }

    if (appliedDimOpacity === config.dimOpacity) {
      return;
    }

    restoreBackgroundDimming();
    options?.onBeforeDimChange?.();
    appliedDimOpacity = config.dimOpacity;

    rootObject.traverse((child) => {
      if (child.name === MEASUREMENTS_GROUP_NAME) {
        return;
      }

      if (
        (child as THREE.Mesh).isMesh &&
        isSurfaceLikeObject(child, focusContext.threeUUIDToJsonObject)
      ) {
        if (child.visible) {
          hiddenSurfaces.set(child, true);
          child.visible = false;
        }
        return;
      }

      const renderable = child as THREE.Object3D & {
        isMesh?: boolean;
        isLine?: boolean;
        material?: THREE.Material | THREE.Material[];
      };
      if ((!renderable.isMesh && !renderable.isLine) || !renderable.material) {
        return;
      }

      const targetOpacity = renderable.isLine
        ? Math.min(0.32, config.dimOpacity + 0.1)
        : config.dimOpacity;

      if (Array.isArray(renderable.material)) {
        const cloned = renderable.material.map((mat) => cloneDimmedMaterial(mat, targetOpacity));
        dimmedMaterials.set(
          renderable as THREE.Object3D & { material: THREE.Material | THREE.Material[] },
          { original: renderable.material, cloned }
        );
        renderable.material = cloned;
      } else {
        const cloned = cloneDimmedMaterial(renderable.material, targetOpacity);
        dimmedMaterials.set(
          renderable as THREE.Object3D & { material: THREE.Material | THREE.Material[] },
          { original: renderable.material, cloned: [cloned] }
        );
        renderable.material = cloned;
      }
    });
  };

  const getSnapshot = (): SceneMeasurementSnapshot => ({
    enabled: config.enabled,
    mode: config.mode,
    draftAtoms: draftAtoms.slice(),
    measurements: measurements.slice()
  });

  const emitChange = () => {
    onChangeCallback?.(getSnapshot());
  };

  const renderMeasurementItem = (item: SceneMeasurementItem, dimActive: boolean) => {
    const { style } = config;
    const color =
      item.kind === 'distance'
        ? style.distanceColor
        : item.kind === 'angle'
          ? style.angleColor
          : style.dihedralColor;

    item.atoms.forEach((atom) => {
      group.add(createPickMarker(atom, color, dimActive));
    });

    if (item.kind === 'distance' && item.atoms.length >= 2) {
      const p0 = toVec3(item.atoms[0].position);
      const p1 = toVec3(item.atoms[1].position);
      group.add(createMeasurementPolyline([p0, p1], color, true));
      if (style.showLabels) {
        const midpoint = p0.clone().add(p1).multiplyScalar(0.5);
        const label = createMeasurementLabel(item.formattedValue, midpoint, 'distance', color);
        if (label) {
          group.add(label);
        }
      }
      return;
    }

    if (item.kind === 'angle' && item.atoms.length >= 3) {
      const p0 = toVec3(item.atoms[0].position);
      const p1 = toVec3(item.atoms[1].position);
      const p2 = toVec3(item.atoms[2].position);
      group.add(createMeasurementPolyline([p0, p1, p2], color, true));
      const { arcPoints, labelPosition } = buildAngleArcGeometryData(
        item.atoms[0].position,
        item.atoms[1].position,
        item.atoms[2].position
      );
      if (arcPoints.length >= 2) {
        const arcTube = createAngleArcTube(arcPoints, color);
        if (arcTube) {
          group.add(arcTube);
        }
        const sector = createAngleSectorMesh(p1, arcPoints, color);
        if (sector) {
          group.add(sector);
        }
      }
      if (style.showLabels) {
        const label = createMeasurementLabel(item.formattedValue, labelPosition, 'angle', color);
        if (label) {
          group.add(label);
        }
      }
      return;
    }

    if (item.kind === 'dihedral' && item.atoms.length >= 4) {
      const p0 = toVec3(item.atoms[0].position);
      const p1 = toVec3(item.atoms[1].position);
      const p2 = toVec3(item.atoms[2].position);
      const p3 = toVec3(item.atoms[3].position);
      group.add(createMeasurementPolyline([p0, p1, p2, p3], color, true));
      group.add(createDihedralPlaneMesh(p0, p1, p2, color));
      group.add(createDihedralPlaneMesh(p1, p2, p3, color));
      if (style.showLabels) {
        const midpoint = p1.clone().add(p2).multiplyScalar(0.5);
        const label = createMeasurementLabel(item.formattedValue, midpoint, 'dihedral', color);
        if (label) {
          group.add(label);
        }
      }
    }
  };

  const renderDraft = () => {
    if (draftAtoms.length === 0) {
      return;
    }
    const { style } = config;
    const color = style.draftColor;
    const points = draftAtoms.map((atom) => toVec3(atom.position));

    draftAtoms.forEach((atom, index) => {
      group.add(createPickMarker(atom, color));
      if (style.showLabels) {
        const badgePos = toVec3(atom.position);
        const badge = createMeasurementLabel(String(index + 1), badgePos, 'draft', color);
        if (badge) {
          group.add(badge);
        }
      }
    });

    if (points.length >= 2) {
      group.add(createMeasurementPolyline(points, color, true));
    }
  };

  const rebuildOverlay = () => {
    disposeObjectTree(group);
    syncBackgroundDimming();
    const hasContent = measurements.length > 0 || draftAtoms.length > 0;
    group.visible = config.enabled && hasContent;
    if (!group.visible) {
      return;
    }

    const dimActive = shouldDimBackground();
    measurements.forEach((item) => renderMeasurementItem(item, dimActive));
    renderDraft();
  };

  const reformatMeasurements = () => {
    measurements = measurements.map((item) =>
      createMeasurementItem(item.id, item.kind, item.atoms, config.style)
    );
  };

  return {
    isEnabled() {
      return config.enabled;
    },
    isDimmingActive() {
      return appliedDimOpacity !== null;
    },
    shouldSuppressSelectionIndicator() {
      return config.enabled && config.suppressSelectionIndicator;
    },
    getGroup() {
      return group;
    },
    getSnapshot,
    setFocusContext(nextContext) {
      restoreBackgroundDimming();
      focusContext = nextContext;
      if (shouldDimBackground()) {
        rebuildOverlay();
      }
    },
    configure(nextConfig, onChange) {
      onChangeCallback = onChange;
      const prev = config;
      const normalized = normalizeConfig(nextConfig);
      config = normalized;

      let stateChanged = false;
      if (prev.mode !== normalized.mode) {
        if (draftAtoms.length > 0) {
          draftAtoms = [];
          stateChanged = true;
        }
        if (!normalized.keepMultiple && measurements.length > 0) {
          measurements = [];
          stateChanged = true;
        }
      }
      if (!normalized.keepMultiple && measurements.length > 1) {
        measurements = measurements.slice(-1);
        stateChanged = true;
      }
      if (!normalized.enabled && (draftAtoms.length > 0 || measurements.length > 0)) {
        draftAtoms = [];
        measurements = [];
        stateChanged = true;
      }
      if (
        prev.style.distancePrecision !== normalized.style.distancePrecision ||
        prev.style.anglePrecision !== normalized.style.anglePrecision
      ) {
        reformatMeasurements();
        stateChanged = true;
      }

      const visualsChanged =
        stateChanged ||
        prev.enabled !== normalized.enabled ||
        prev.mode !== normalized.mode ||
        prev.keepMultiple !== normalized.keepMultiple ||
        prev.dimUnselected !== normalized.dimUnselected ||
        prev.dimOpacity !== normalized.dimOpacity ||
        JSON.stringify(prev.style) !== JSON.stringify(normalized.style);

      if (visualsChanged) {
        rebuildOverlay();
      }
      if (stateChanged || prev.enabled !== normalized.enabled || prev.mode !== normalized.mode) {
        emitChange();
      }
      return visualsChanged;
    },
    pickAtom(atom) {
      if (!config.enabled) {
        return false;
      }

      // Guard against accidental double-click on the exact same atom sphere.
      const lastPicked = draftAtoms[draftAtoms.length - 1];
      if (lastPicked && lastPicked.id === atom.id) {
        return false;
      }

      // When single-measurement mode is active (default), starting a new measurement
      // immediately clears the previous completed annotation so the canvas stays clean.
      if (!config.keepMultiple && draftAtoms.length === 0 && measurements.length > 0) {
        measurements = [];
      }

      const needed = requiredAtomCount(config.mode);
      const nextDraft = [...draftAtoms, atom];
      if (nextDraft.length < needed) {
        draftAtoms = nextDraft;
        rebuildOverlay();
        emitChange();
        return true;
      }

      const id = `mcv-measure-${nextMeasurementId++}`;
      const item = createMeasurementItem(id, config.mode, nextDraft.slice(0, needed), config.style);
      measurements = config.keepMultiple ? [...measurements, item] : [item];
      draftAtoms = [];
      rebuildOverlay();
      emitChange();
      return true;
    },
    clearDraft() {
      if (draftAtoms.length === 0) {
        return false;
      }
      draftAtoms = [];
      rebuildOverlay();
      emitChange();
      return true;
    },
    removeMeasurement(id) {
      const next = measurements.filter((item) => item.id !== id);
      if (next.length === measurements.length) {
        return false;
      }
      measurements = next;
      rebuildOverlay();
      emitChange();
      return true;
    },
    clearMeasurements() {
      if (measurements.length === 0 && draftAtoms.length === 0) {
        return false;
      }
      measurements = [];
      draftAtoms = [];
      rebuildOverlay();
      emitChange();
      return true;
    },
    clear() {
      const hadContent = measurements.length > 0 || draftAtoms.length > 0;
      measurements = [];
      draftAtoms = [];
      restoreBackgroundDimming();
      disposeObjectTree(group);
      group.visible = false;
      if (hadContent) {
        emitChange();
      }
    },
    destroy() {
      measurements = [];
      draftAtoms = [];
      onChangeCallback = undefined;
      restoreBackgroundDimming();
      focusContext = { rootObject: null, threeUUIDToJsonObject: {} };
      disposeObjectTree(group);
      if (group.parent) {
        group.parent.remove(group);
      }
    }
  };
}
