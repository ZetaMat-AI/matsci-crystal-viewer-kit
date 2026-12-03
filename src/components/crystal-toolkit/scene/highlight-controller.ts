import * as THREE from 'three';
import { markSharedThreeResource } from '../utils';
import type { SceneJsonObject } from './scene-types';

type SceneJsonLike = SceneJsonObject & Record<string, any>;

export const HIGHLIGHTS_GROUP_NAME = '__mcv_highlights__';

const DEFAULT_HALO_COLOR = '#2563eb';
const DEFAULT_HALO_OPACITY = 0.82;
const DEFAULT_HALO_SCALE = 1.22;
const DEFAULT_RING_COLOR = '#2563eb';
const DEFAULT_RING_SCALE = 1.32;
const DEFAULT_RING_OPACITY = 0;
const DEFAULT_ATOM_RADIUS = 0.55;
const RING_SEGMENTS = 32;

export interface SceneHighlightStyle {
  /** Silhouette rim highlight color around each selected atom. @default '#2563eb' */
  haloColor?: string;
  /** Highlight rim opacity (0..1). Set 0 to hide. @default 0.82 */
  haloOpacity?: number;
  /** Highlight rim radius multiplier relative to the highlighted atom radius. @default 1.22 */
  haloScale?: number;
  /** Optional orthogonal ring indicator color (disabled by default when `ringOpacity` is 0). @default '#2563eb' */
  ringColor?: string;
  /** Orthogonal ring radius multiplier relative to the highlighted atom radius. @default 1.32 */
  ringScale?: number;
  /** Orthogonal ring opacity (0..1). Set > 0 to opt in to 3-axis wireframe rings. @default 0 */
  ringOpacity?: number;
}

export interface SceneHighlightItem {
  /** Match sphere atoms by 0-based site index (`atom_idx`, `unit_cell_atom_idx`, or `atomNumber - 1`). */
  siteIndex?: number;
  /** Match scene nodes by `name`. */
  objectName?: string;
  /** Match scene nodes by computed `id`. */
  objectId?: string;
  /** Per-item visual style override. */
  style?: SceneHighlightStyle;
}

export interface SceneHighlightsConfig {
  /**
   * Explicitly enable or disable controlled multi-point highlights.
   * When omitted on a config object, highlights are enabled (`true`).
   * @default true
   */
  enabled?: boolean;
  /** Highlight targets: 0-based site indices (numbers) or structured target descriptors. */
  items?: readonly (number | SceneHighlightItem)[];
  /** Shorthand for highlighting 0-based site indices (merged with `items`). */
  siteIndices?: readonly number[];
  /** Shorthand for highlighting named scene objects (merged with `items`). */
  objectNames?: readonly string[];
  /** Default visual style applied to all highlighted markers unless overridden per item. */
  style?: SceneHighlightStyle;
  /**
   * Suppress the built-in single-click selection indicator (`outline` / `screen-box`)
   * while controlled highlights are active.
   * @default true
   */
  suppressSelectionIndicator?: boolean;
}

/**
 * Opt-in controlled multi-point highlight prop for `CrystalToolkitScene`.
 * - `undefined` or `false`: disabled (no highlight objects are created).
 * - `readonly (number | SceneHighlightItem)[]`: shorthand list of 0-based site indices or target descriptors.
 * - `SceneHighlightsConfig`: full configuration with defaults, style, and options.
 */
export type SceneHighlightsProp =
  | false
  | readonly (number | SceneHighlightItem)[]
  | SceneHighlightsConfig;

export interface HighlightSyncContext {
  threeUUIDToJsonObject: Record<string, SceneJsonLike>;
  computeIdToThree: Record<string, THREE.Object3D>;
  objectNameIndex: Map<string, THREE.Object3D>;
  sphereScale: number;
}

export interface HighlightSyncResult {
  enabled: boolean;
  suppressSelectionIndicator: boolean;
  markerCount: number;
}

export interface HighlightController {
  isEnabled(): boolean;
  shouldSuppressSelectionIndicator(): boolean;
  getGroup(): THREE.Group;
  sync(
    highlights: SceneHighlightsProp | undefined,
    context: HighlightSyncContext
  ): HighlightSyncResult;
  clear(): void;
  destroy(): void;
}

interface ResolvedHighlightStyle {
  haloColor: string;
  haloOpacity: number;
  haloScale: number;
  ringColor: string;
  ringScale: number;
  ringOpacity: number;
}

interface NormalizedHighlights {
  enabled: boolean;
  suppressSelectionIndicator: boolean;
  siteStyles: Map<number, ResolvedHighlightStyle>;
  objectNameStyles: Map<string, ResolvedHighlightStyle>;
  objectIdStyles: Map<string, ResolvedHighlightStyle>;
}

interface ResolvedMarkerTarget {
  center: THREE.Vector3;
  radius: number;
  style: ResolvedHighlightStyle;
}

function resolveStyle(
  base?: SceneHighlightStyle,
  override?: SceneHighlightStyle
): ResolvedHighlightStyle {
  return {
    haloColor: override?.haloColor ?? base?.haloColor ?? DEFAULT_HALO_COLOR,
    haloOpacity: clampOpacity(override?.haloOpacity ?? base?.haloOpacity ?? DEFAULT_HALO_OPACITY),
    haloScale: positiveNumber(override?.haloScale ?? base?.haloScale, DEFAULT_HALO_SCALE),
    ringColor: override?.ringColor ?? base?.ringColor ?? DEFAULT_RING_COLOR,
    ringScale: positiveNumber(override?.ringScale ?? base?.ringScale, DEFAULT_RING_SCALE),
    ringOpacity: clampOpacity(override?.ringOpacity ?? base?.ringOpacity ?? DEFAULT_RING_OPACITY)
  };
}

function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function positiveNumber(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function normalizeHighlights(
  highlights: SceneHighlightsProp | undefined
): NormalizedHighlights {
  const siteStyles = new Map<number, ResolvedHighlightStyle>();
  const objectNameStyles = new Map<string, ResolvedHighlightStyle>();
  const objectIdStyles = new Map<string, ResolvedHighlightStyle>();

  if (highlights === undefined || highlights === false) {
    return {
      enabled: false,
      suppressSelectionIndicator: false,
      siteStyles,
      objectNameStyles,
      objectIdStyles
    };
  }

  const config: SceneHighlightsConfig = Array.isArray(highlights)
    ? { enabled: true, items: highlights as readonly (number | SceneHighlightItem)[] }
    : (highlights as SceneHighlightsConfig);

  if (config.enabled === false) {
    return {
      enabled: false,
      suppressSelectionIndicator: false,
      siteStyles,
      objectNameStyles,
      objectIdStyles
    };
  }

  const baseStyle = resolveStyle(config.style);

  if (config.siteIndices) {
    for (const siteIndex of config.siteIndices) {
      if (isNonNegativeInteger(siteIndex)) {
        siteStyles.set(siteIndex, baseStyle);
      }
    }
  }

  if (config.objectNames) {
    for (const objectName of config.objectNames) {
      if (typeof objectName === 'string' && objectName.length > 0) {
        objectNameStyles.set(objectName, baseStyle);
      }
    }
  }

  if (config.items) {
    for (const entry of config.items) {
      if (typeof entry === 'number') {
        if (isNonNegativeInteger(entry)) {
          siteStyles.set(entry, baseStyle);
        }
        continue;
      }

      if (!entry || typeof entry !== 'object') {
        continue;
      }

      const itemStyle = entry.style ? resolveStyle(config.style, entry.style) : baseStyle;
      if (isNonNegativeInteger(entry.siteIndex)) {
        siteStyles.set(entry.siteIndex, itemStyle);
      }
      if (typeof entry.objectName === 'string' && entry.objectName.length > 0) {
        objectNameStyles.set(entry.objectName, itemStyle);
      }
      if (typeof entry.objectId === 'string' && entry.objectId.length > 0) {
        objectIdStyles.set(entry.objectId, itemStyle);
      }
    }
  }

  return {
    enabled: true,
    suppressSelectionIndicator: config.suppressSelectionIndicator ?? true,
    siteStyles,
    objectNameStyles,
    objectIdStyles
  };
}

function isObjectVisibleInHierarchy(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (!current.visible) {
      return false;
    }
    current = current.parent;
  }
  return true;
}

function readIndexFromMetadata(value: unknown, positionIndex: number): number | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of ['atom_idx', 'unit_cell_atom_idx']) {
    const candidate = record[key];
    const raw = Array.isArray(candidate) ? candidate[positionIndex] : candidate;
    if (isNonNegativeInteger(raw)) {
      return raw;
    }
  }
  return null;
}

function readMetadataIndex(value: unknown, positionIndex: number): number | null {
  const metadata = Array.isArray(value) ? value : [value];
  const perPosition = metadata[positionIndex];
  const direct = readIndexFromMetadata(perPosition, 0);
  if (direct !== null) {
    return direct;
  }
  return metadata.length > 0 ? readIndexFromMetadata(metadata[0], positionIndex) : null;
}

function detectMetadataUsesZeroBased(
  threeUUIDToJsonObject: Record<string, SceneJsonLike>
): boolean {
  for (const jsonObject of Object.values(threeUUIDToJsonObject)) {
    if (jsonObject?.type !== 'spheres' || !Array.isArray(jsonObject.positions)) {
      continue;
    }
    for (let index = 0; index < jsonObject.positions.length; index += 1) {
      const metadataIndex = readMetadataIndex(jsonObject._meta ?? jsonObject, index);
      if (metadataIndex === 0) {
        return true;
      }
    }
  }
  return false;
}

function resolveSphereSiteIndex(
  jsonObject: SceneJsonLike,
  positionIndex: number,
  metadataUsesZeroBased: boolean
): number | null {
  if (isPositiveInteger(jsonObject.atomNumber)) {
    return jsonObject.atomNumber - 1;
  }
  const metadataIndex = readMetadataIndex(jsonObject._meta ?? jsonObject, positionIndex);
  if (metadataIndex === null) {
    return null;
  }
  const siteIndex = metadataUsesZeroBased ? metadataIndex : metadataIndex - 1;
  return siteIndex >= 0 ? siteIndex : null;
}

function createOrthogonalRingsGeometry(segments: number): THREE.BufferGeometry {
  const vertices: number[] = [];
  for (let step = 0; step < segments; step += 1) {
    const angleA = (step / segments) * Math.PI * 2;
    const angleB = ((step + 1) / segments) * Math.PI * 2;
    const cosA = Math.cos(angleA);
    const sinA = Math.sin(angleA);
    const cosB = Math.cos(angleB);
    const sinB = Math.sin(angleB);

    // XY ring
    vertices.push(cosA, sinA, 0, cosB, sinB, 0);
    // XZ ring
    vertices.push(cosA, 0, sinA, cosB, 0, sinB);
    // YZ ring
    vertices.push(0, cosA, sinA, 0, cosB, sinB);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geometry;
}

function extractSphereTargetsFromObject(
  hostObject: THREE.Object3D,
  jsonObject: SceneJsonLike,
  sphereScale: number,
  styleSelector: (positionIndex: number) => ResolvedHighlightStyle | undefined,
  targets: ResolvedMarkerTarget[]
): void {
  if (!isObjectVisibleInHierarchy(hostObject) || !Array.isArray(jsonObject.positions)) {
    return;
  }

  hostObject.updateWorldMatrix(true, true);

  const firstChild = hostObject.children[0];
  if (firstChild instanceof THREE.InstancedMesh) {
    const instanceMatrix = new THREE.Matrix4();
    const worldMatrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const count = Math.min(firstChild.count, jsonObject.positions.length);

    for (let positionIndex = 0; positionIndex < count; positionIndex += 1) {
      const style = styleSelector(positionIndex);
      if (!style) {
        continue;
      }
      firstChild.getMatrixAt(positionIndex, instanceMatrix);
      worldMatrix.multiplyMatrices(firstChild.matrixWorld, instanceMatrix);
      worldMatrix.decompose(position, quaternion, scale);
      const radius = Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z));
      targets.push({
        center: position.clone(),
        radius: radius > 0 ? radius : DEFAULT_ATOM_RADIUS * sphereScale,
        style
      });
    }
    return;
  }

  const baseRadius =
    (typeof jsonObject.radius === 'number' && Number.isFinite(jsonObject.radius) && jsonObject.radius > 0
      ? jsonObject.radius
      : DEFAULT_ATOM_RADIUS) * sphereScale;
  const worldPosition = new THREE.Vector3();
  const worldScale = new THREE.Vector3();

  for (let positionIndex = 0; positionIndex < jsonObject.positions.length; positionIndex += 1) {
    const style = styleSelector(positionIndex);
    if (!style) {
      continue;
    }
    const childMesh = hostObject.children[positionIndex];
    if (childMesh) {
      childMesh.getWorldPosition(worldPosition);
      childMesh.getWorldScale(worldScale);
      const maxScale = Math.max(
        Math.abs(worldScale.x),
        Math.abs(worldScale.y),
        Math.abs(worldScale.z),
        1
      );
      targets.push({
        center: worldPosition.clone(),
        radius: baseRadius * maxScale,
        style
      });
    } else {
      const rawPos = jsonObject.positions[positionIndex];
      if (Array.isArray(rawPos) && rawPos.length === 3) {
        worldPosition.set(rawPos[0], rawPos[1], rawPos[2]).applyMatrix4(hostObject.matrixWorld);
        targets.push({
          center: worldPosition.clone(),
          radius: baseRadius,
          style
        });
      }
    }
  }
}

function collectObjectTargets(
  rootObject: THREE.Object3D,
  style: ResolvedHighlightStyle,
  context: HighlightSyncContext,
  targets: ResolvedMarkerTarget[]
): void {
  if (!isObjectVisibleInHierarchy(rootObject)) {
    return;
  }

  let matchedSphere = false;
  rootObject.traverse((node) => {
    const jsonObject = context.threeUUIDToJsonObject[node.uuid];
    if (jsonObject?.type === 'spheres') {
      matchedSphere = true;
      extractSphereTargetsFromObject(
        node,
        jsonObject,
        context.sphereScale,
        () => style,
        targets
      );
    }
  });

  if (matchedSphere) {
    return;
  }

  rootObject.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(rootObject);
  if (bounds.isEmpty()) {
    return;
  }
  const boundingSphere = new THREE.Sphere();
  bounds.getBoundingSphere(boundingSphere);
  if (Number.isFinite(boundingSphere.radius) && boundingSphere.radius > 0) {
    targets.push({
      center: boundingSphere.center.clone(),
      radius: boundingSphere.radius,
      style
    });
  }
}

export function createHighlightController(rootScene: THREE.Scene): HighlightController {
  const group = new THREE.Group();
  group.name = HIGHLIGHTS_GROUP_NAME;
  group.renderOrder = 2;

  let enabled = false;
  let suppressSelectionIndicator = false;
  let haloGeometry: THREE.SphereGeometry | null = null;
  let ringGeometry: THREE.BufferGeometry | null = null;
  const haloMaterials = new Map<string, THREE.MeshBasicMaterial>();
  const ringMaterials = new Map<string, THREE.LineBasicMaterial>();

  const ensureHaloGeometry = () => {
    if (!haloGeometry) {
      haloGeometry = markSharedThreeResource(new THREE.SphereGeometry(1, 32, 24));
    }
    return haloGeometry;
  };

  const ensureRingGeometry = () => {
    if (!ringGeometry) {
      ringGeometry = markSharedThreeResource(createOrthogonalRingsGeometry(RING_SEGMENTS));
    }
    return ringGeometry;
  };

  const getHaloMaterial = (color: string, opacity: number) => {
    const key = `${color}:${opacity}`;
    let material = haloMaterials.get(key);
    if (!material) {
      material = markSharedThreeResource(
        new THREE.MeshBasicMaterial({
          color,
          transparent: opacity < 1,
          opacity,
          depthWrite: false,
          side: THREE.BackSide
        })
      );
      haloMaterials.set(key, material);
    }
    return material;
  };

  const getRingMaterial = (color: string, opacity: number) => {
    const key = `${color}:${opacity}`;
    let material = ringMaterials.get(key);
    if (!material) {
      material = markSharedThreeResource(
        new THREE.LineBasicMaterial({
          color,
          transparent: opacity < 1,
          opacity,
          depthWrite: false
        })
      );
      ringMaterials.set(key, material);
    }
    return material;
  };

  const clearGroup = () => {
    group.clear();
    if (group.parent === rootScene) {
      rootScene.remove(group);
    }
  };

  return {
    isEnabled() {
      return enabled;
    },
    shouldSuppressSelectionIndicator() {
      return enabled && suppressSelectionIndicator;
    },
    getGroup() {
      return group;
    },
    clear() {
      clearGroup();
    },
    sync(highlights, context) {
      const normalized = normalizeHighlights(highlights);
      enabled = normalized.enabled;
      suppressSelectionIndicator = normalized.suppressSelectionIndicator;

      clearGroup();

      if (!normalized.enabled) {
        return { enabled: false, suppressSelectionIndicator: false, markerCount: 0 };
      }

      const targets: ResolvedMarkerTarget[] = [];

      if (normalized.siteStyles.size > 0) {
        const metadataUsesZeroBased = detectMetadataUsesZeroBased(context.threeUUIDToJsonObject);
        const visitedUuids = new Set<string>();

        for (const threeObject of Object.values(context.computeIdToThree)) {
          if (visitedUuids.has(threeObject.uuid)) {
            continue;
          }
          const jsonObject = context.threeUUIDToJsonObject[threeObject.uuid];
          if (jsonObject?.type !== 'spheres') {
            continue;
          }
          visitedUuids.add(threeObject.uuid);
          extractSphereTargetsFromObject(
            threeObject,
            jsonObject,
            context.sphereScale,
            (positionIndex) => {
              const siteIndex = resolveSphereSiteIndex(
                jsonObject,
                positionIndex,
                metadataUsesZeroBased
              );
              return siteIndex !== null ? normalized.siteStyles.get(siteIndex) : undefined;
            },
            targets
          );
        }
      }

      if (normalized.objectNameStyles.size > 0) {
        for (const [objectName, style] of normalized.objectNameStyles.entries()) {
          const object = context.objectNameIndex.get(objectName);
          if (object) {
            collectObjectTargets(object, style, context, targets);
          }
        }
      }

      if (normalized.objectIdStyles.size > 0) {
        for (const [objectId, style] of normalized.objectIdStyles.entries()) {
          const object = context.computeIdToThree[objectId];
          if (object) {
            collectObjectTargets(object, style, context, targets);
          }
        }
      }

      if (targets.length === 0) {
        return {
          enabled: true,
          suppressSelectionIndicator,
          markerCount: 0
        };
      }

      const dedupedKeys = new Set<string>();
      for (const target of targets) {
        const key = `${Math.round(target.center.x * 1000)}:${Math.round(target.center.y * 1000)}:${Math.round(target.center.z * 1000)}:${Math.round(target.radius * 1000)}`;
        if (dedupedKeys.has(key)) {
          continue;
        }
        dedupedKeys.add(key);

        if (target.style.haloOpacity > 0) {
          const haloMesh = new THREE.Mesh(
            ensureHaloGeometry(),
            getHaloMaterial(target.style.haloColor, target.style.haloOpacity)
          );
          haloMesh.position.copy(target.center);
          haloMesh.scale.setScalar(target.radius * target.style.haloScale);
          haloMesh.renderOrder = 2;
          group.add(haloMesh);
        }

        if (target.style.ringOpacity > 0) {
          const ringLines = new THREE.LineSegments(
            ensureRingGeometry(),
            getRingMaterial(target.style.ringColor, target.style.ringOpacity)
          );
          ringLines.position.copy(target.center);
          ringLines.scale.setScalar(target.radius * target.style.ringScale);
          ringLines.renderOrder = 3;
          group.add(ringLines);
        }
      }

      if (group.children.length > 0 && group.parent !== rootScene) {
        rootScene.add(group);
      }

      return {
        enabled: true,
        suppressSelectionIndicator,
        markerCount: dedupedKeys.size
      };
    },
    destroy() {
      enabled = false;
      suppressSelectionIndicator = false;
      clearGroup();
      haloGeometry?.dispose();
      haloGeometry = null;
      ringGeometry?.dispose();
      ringGeometry = null;
      haloMaterials.forEach((material) => material.dispose());
      haloMaterials.clear();
      ringMaterials.forEach((material) => material.dispose());
      ringMaterials.clear();
    }
  };
}
