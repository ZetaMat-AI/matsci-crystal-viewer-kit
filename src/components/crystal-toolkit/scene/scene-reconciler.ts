import * as THREE from 'three';
import { disposeSceneHierarchy } from '../utils';
import { JSON3DObject, type ThreePosition } from './constants';
import type { SceneGraphJsonObject } from './scene-graph';
import type { InPlacePatchResult, ThreeBuilder } from './three_builder';

export interface ReconcileSceneGraphOptions {
  rootObject: THREE.Object3D;
  prevSceneJson: SceneGraphJsonObject;
  nextSceneJson: SceneGraphJsonObject;
  extractAxis: boolean;
  threeUUIDToJsonObject: Record<string, SceneGraphJsonObject>;
  computeIdToThree: Record<string, THREE.Object3D>;
  objectBuilder: ThreeBuilder;
  makeLeafObject: (
    objectJson: SceneGraphJsonObject,
    options?: { instancedHeadroom?: boolean }
  ) => THREE.Object3D;
  updateLeafRegistration: (
    hostObject: THREE.Object3D,
    prevJson: SceneGraphJsonObject,
    nextJson: SceneGraphJsonObject
  ) => void;
  unregisterLeafObject: (hostObject: THREE.Object3D) => void;
}

export interface ReconcileSceneGraphResult {
  compatible: boolean;
  changed: boolean;
  topologyChanged: boolean;
  axisChanged: boolean;
  axisJson: SceneGraphJsonObject | null;
  removedUuids: Set<string>;
}

const IGNORED_DIFF_KEYS = new Set(['id']);

function hasAnimatedNode(node: SceneGraphJsonObject | undefined): boolean {
  if (!node || typeof node !== 'object') {
    return false;
  }
  if (node.animate) {
    return true;
  }
  if (Array.isArray(node.contents)) {
    for (let index = 0; index < node.contents.length; index += 1) {
      if (hasAnimatedNode(node.contents[index] as SceneGraphJsonObject)) {
        return true;
      }
    }
  }
  return false;
}

function areJsonValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (a == null || b == null || typeof a !== typeof b) {
    return false;
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let index = 0; index < a.length; index += 1) {
      if (!areJsonValuesEqual(a[index], b[index])) {
        return false;
      }
    }
    return true;
  }
  if (typeof a === 'object') {
    const objA = a as Record<string, unknown>;
    const objB = b as Record<string, unknown>;
    const keysA = Object.keys(objA).filter((key) => !IGNORED_DIFF_KEYS.has(key));
    const keysB = Object.keys(objB).filter((key) => !IGNORED_DIFF_KEYS.has(key));
    if (keysA.length !== keysB.length) {
      return false;
    }
    for (let index = 0; index < keysA.length; index += 1) {
      const key = keysA[index];
      if (!(key in objB) || !areJsonValuesEqual(objA[key], objB[key])) {
        return false;
      }
    }
    return true;
  }
  return false;
}

function originsEqual(a: ThreePosition | undefined, b: ThreePosition | undefined): boolean {
  const ax = a?.[0] ?? 0;
  const ay = a?.[1] ?? 0;
  const az = a?.[2] ?? 0;
  const bx = b?.[0] ?? 0;
  const by = b?.[1] ?? 0;
  const bz = b?.[2] ?? 0;
  return ax === bx && ay === by && az === bz;
}

function getLeafMatchKey(leaf: SceneGraphJsonObject): string | null {
  if (leaf.type === JSON3DObject.CYLINDERS) {
    if (typeof leaf.element === 'string' && leaf.element) {
      return `cylinders:el:${leaf.element}`;
    }
    if (typeof leaf.color === 'string' && leaf.color) {
      return `cylinders:color:${leaf.color}`;
    }
  }
  return null;
}

function findAxisJson(
  container: SceneGraphJsonObject
): SceneGraphJsonObject | null {
  if (!Array.isArray(container.contents)) {
    return null;
  }
  for (let index = 0; index < container.contents.length; index += 1) {
    const child = container.contents[index] as SceneGraphJsonObject;
    if (!child.type && child.name === 'axes') {
      return child;
    }
    if (!child.type && Array.isArray(child.contents)) {
      const nested = findAxisJson(child);
      if (nested) {
        return nested;
      }
    }
  }
  return null;
}

export function reconcileSceneGraph({
  rootObject,
  prevSceneJson,
  nextSceneJson,
  extractAxis,
  threeUUIDToJsonObject,
  computeIdToThree,
  objectBuilder,
  makeLeafObject,
  updateLeafRegistration,
  unregisterLeafObject
}: ReconcileSceneGraphOptions): ReconcileSceneGraphResult {
  const removedUuids = new Set<string>();

  if (
    prevSceneJson.app === 'phonon' ||
    nextSceneJson.app === 'phonon' ||
    !Array.isArray(prevSceneJson.contents) ||
    !Array.isArray(nextSceneJson.contents) ||
    hasAnimatedNode(prevSceneJson) ||
    hasAnimatedNode(nextSceneJson)
  ) {
    return {
      compatible: false,
      changed: false,
      topologyChanged: false,
      axisChanged: false,
      axisJson: null,
      removedUuids
    };
  }

  let changed = false;
  let topologyChanged = false;

  if (nextSceneJson.name && rootObject.name !== nextSceneJson.name) {
    rootObject.name = nextSceneJson.name;
    topologyChanged = true;
  }
  if (nextSceneJson.visible !== undefined && rootObject.visible !== Boolean(nextSceneJson.visible)) {
    rootObject.visible = Boolean(nextSceneJson.visible);
    changed = true;
  }

  const unregisterSubtree = (
    threeObject: THREE.Object3D | undefined,
    jsonNode: SceneGraphJsonObject
  ) => {
    if (jsonNode.id && computeIdToThree[jsonNode.id] === threeObject) {
      delete computeIdToThree[jsonNode.id];
    }
    if (threeObject) {
      threeObject.traverse((node) => {
        if (threeUUIDToJsonObject[node.uuid]) {
          delete threeUUIDToJsonObject[node.uuid];
        }
        unregisterLeafObject(node);
        removedUuids.add(node.uuid);
      });
    }
    if (!jsonNode.type && Array.isArray(jsonNode.contents)) {
      for (let index = 0; index < jsonNode.contents.length; index += 1) {
        const childJson = jsonNode.contents[index] as SceneGraphJsonObject;
        const childThree = childJson.id ? computeIdToThree[childJson.id] : undefined;
        unregisterSubtree(childThree, childJson);
      }
    }
  };

  const buildSubtree = (
    containerJson: SceneGraphJsonObject,
    parentThree: THREE.Object3D,
    currentId: string
  ) => {
    const contents = Array.isArray(containerJson.contents) ? containerJson.contents : [];
    for (let index = 0; index < contents.length; index += 1) {
      const childJson = contents[index] as SceneGraphJsonObject;
      if (childJson.type) {
        const objectId = `${currentId}--${index}`;
        const threeObject = makeLeafObject(childJson, { instancedHeadroom: true });
        parentThree.add(threeObject);
        threeUUIDToJsonObject[threeObject.uuid] = childJson;
        computeIdToThree[objectId] = threeObject;
        childJson.id = objectId;
        continue;
      }

      const groupName = childJson.name ?? '';
      if (extractAxis && groupName === 'axes') {
        continue;
      }

      const groupObject = new THREE.Object3D();
      groupObject.name = groupName;
      const objectId = `${currentId}--${groupName}`;
      computeIdToThree[objectId] = groupObject;
      childJson.id = objectId;
      groupObject.visible = childJson.visible === undefined ? true : Boolean(childJson.visible);
      if (childJson.origin) {
        const [ox, oy, oz] = childJson.origin as ThreePosition;
        groupObject.position.set(ox, oy, oz);
        groupObject.updateMatrix();
      }
      parentThree.add(groupObject);
      buildSubtree(childJson, groupObject, objectId);
    }
  };

  const patchLeaf = (
    threeObject: THREE.Object3D,
    prevLeaf: SceneGraphJsonObject,
    nextLeaf: SceneGraphJsonObject
  ): InPlacePatchResult => {
    if (prevLeaf.type !== nextLeaf.type) {
      return 'incompatible';
    }
    switch (nextLeaf.type as JSON3DObject) {
      case JSON3DObject.SPHERES:
        return objectBuilder.patchSphereInPlace(threeObject, prevLeaf, nextLeaf);
      case JSON3DObject.CYLINDERS:
        return objectBuilder.patchCylindersInPlace(threeObject, prevLeaf, nextLeaf);
      case JSON3DObject.LINES:
        return objectBuilder.patchLineInPlace(threeObject, prevLeaf, nextLeaf);
      default:
        return areJsonValuesEqual(prevLeaf, nextLeaf) ? 'unchanged' : 'incompatible';
    }
  };

  const reconcileContainer = (
    prevContainer: SceneGraphJsonObject,
    nextContainer: SceneGraphJsonObject,
    parentThree: THREE.Object3D,
    currentId: string
  ) => {
    const prevContents = Array.isArray(prevContainer.contents)
      ? (prevContainer.contents as SceneGraphJsonObject[])
      : [];
    const nextContents = Array.isArray(nextContainer.contents)
      ? (nextContainer.contents as SceneGraphJsonObject[])
      : [];

    type PrevEntry = {
      json: SceneGraphJsonObject;
      three: THREE.Object3D;
      used: boolean;
    };

    let prevGroupsByName: Map<string, PrevEntry> | null = null;
    const prevLeavesByIndex: (PrevEntry | undefined)[] = [];
    let prevLeavesByKey: Map<string, PrevEntry[]> | null = null;

    for (let index = 0; index < prevContents.length; index += 1) {
      const prevChild = prevContents[index];
      if (!prevChild.type) {
        const groupName = prevChild.name ?? '';
        if (extractAxis && groupName === 'axes') {
          continue;
        }
        const prevThree = prevChild.id ? computeIdToThree[prevChild.id] : undefined;
        if (prevThree) {
          if (!prevGroupsByName) {
            prevGroupsByName = new Map<string, PrevEntry>();
          }
          if (!prevGroupsByName.has(groupName)) {
            prevGroupsByName.set(groupName, { json: prevChild, three: prevThree, used: false });
          }
        }
      } else {
        const prevThree = prevChild.id ? computeIdToThree[prevChild.id] : undefined;
        if (prevThree) {
          const entry: PrevEntry = { json: prevChild, three: prevThree, used: false };
          prevLeavesByIndex[index] = entry;
          const key = getLeafMatchKey(prevChild);
          if (key) {
            if (!prevLeavesByKey) {
              prevLeavesByKey = new Map<string, PrevEntry[]>();
            }
            const bucket = prevLeavesByKey.get(key);
            if (bucket) {
              bucket.push(entry);
            } else {
              prevLeavesByKey.set(key, [entry]);
            }
          }
        }
      }
    }

    for (let index = 0; index < nextContents.length; index += 1) {
      const nextChild = nextContents[index];
      if (!nextChild.type) {
        const groupName = nextChild.name ?? '';
        if (extractAxis && groupName === 'axes') {
          continue;
        }
        const objectId = `${currentId}--${groupName}`;
        const prevGroup = prevGroupsByName?.get(groupName);

        if (prevGroup && !prevGroup.used) {
          prevGroup.used = true;
          const groupThree = prevGroup.three;
          nextChild.id = objectId;
          computeIdToThree[objectId] = groupThree;

          const prevVisible =
            prevGroup.json.visible === undefined ? true : Boolean(prevGroup.json.visible);
          const nextVisible =
            nextChild.visible === undefined ? true : Boolean(nextChild.visible);
          if (prevVisible !== nextVisible) {
            groupThree.visible = nextVisible;
            changed = true;
          }

          if (
            !originsEqual(
              prevGroup.json.origin as ThreePosition | undefined,
              nextChild.origin as ThreePosition | undefined
            )
          ) {
            const nextOrigin = nextChild.origin as ThreePosition | undefined;
            groupThree.position.set(
              nextOrigin?.[0] ?? 0,
              nextOrigin?.[1] ?? 0,
              nextOrigin?.[2] ?? 0
            );
            groupThree.updateMatrix();
            changed = true;
          }

          reconcileContainer(prevGroup.json, nextChild, groupThree, objectId);
        } else {
          const groupObject = new THREE.Object3D();
          groupObject.name = groupName;
          computeIdToThree[objectId] = groupObject;
          nextChild.id = objectId;
          groupObject.visible = nextChild.visible === undefined ? true : Boolean(nextChild.visible);
          if (nextChild.origin) {
            const [ox, oy, oz] = nextChild.origin as ThreePosition;
            groupObject.position.set(ox, oy, oz);
            groupObject.updateMatrix();
          }
          parentThree.add(groupObject);
          buildSubtree(nextChild, groupObject, objectId);
          changed = true;
          topologyChanged = true;
        }
        continue;
      }

      // Leaf node reconciliation
      const objectId = `${currentId}--${index}`;
      const matchKey = getLeafMatchKey(nextChild);
      let prevLeafEntry: PrevEntry | undefined;

      if (matchKey && prevLeavesByKey) {
        const bucket = prevLeavesByKey.get(matchKey);
        prevLeafEntry = bucket?.find((candidate) => !candidate.used);
      }
      if (!prevLeafEntry) {
        const byIndex = index < prevLeavesByIndex.length ? prevLeavesByIndex[index] : undefined;
        if (byIndex && !byIndex.used) {
          prevLeafEntry = byIndex;
        }
      }

      if (prevLeafEntry) {
        const patchResult = patchLeaf(prevLeafEntry.three, prevLeafEntry.json, nextChild);
        if (patchResult !== 'incompatible') {
          prevLeafEntry.used = true;
          const prevId = prevLeafEntry.json.id;
          if (prevId && prevId !== objectId && computeIdToThree[prevId] === prevLeafEntry.three) {
            delete computeIdToThree[prevId];
          }
          nextChild.id = objectId;
          computeIdToThree[objectId] = prevLeafEntry.three;
          threeUUIDToJsonObject[prevLeafEntry.three.uuid] = nextChild;
          updateLeafRegistration(prevLeafEntry.three, prevLeafEntry.json, nextChild);
          if (patchResult === 'patched') {
            changed = true;
          }
          continue;
        }

        // Incompatible leaf: replace only this leaf while keeping sibling objects intact.
        prevLeafEntry.used = true;
        unregisterSubtree(prevLeafEntry.three, prevLeafEntry.json);
        parentThree.remove(prevLeafEntry.three);
        disposeSceneHierarchy(prevLeafEntry.three);
      }

      const newThreeObject = makeLeafObject(nextChild, { instancedHeadroom: true });
      parentThree.add(newThreeObject);
      nextChild.id = objectId;
      computeIdToThree[objectId] = newThreeObject;
      threeUUIDToJsonObject[newThreeObject.uuid] = nextChild;
      changed = true;
      topologyChanged = true;
    }

    // Remove and dispose unused previous groups and leaves.
    prevGroupsByName?.forEach((entry) => {
      if (entry.used) {
        return;
      }
      unregisterSubtree(entry.three, entry.json);
      parentThree.remove(entry.three);
      disposeSceneHierarchy(entry.three);
      changed = true;
      topologyChanged = true;
    });

    for (let index = 0; index < prevLeavesByIndex.length; index += 1) {
      const entry = prevLeavesByIndex[index];
      if (!entry || entry.used) {
        continue;
      }
      unregisterSubtree(entry.three, entry.json);
      parentThree.remove(entry.three);
      disposeSceneHierarchy(entry.three);
      changed = true;
      topologyChanged = true;
    }
  };

  reconcileContainer(prevSceneJson, nextSceneJson, rootObject, '');

  const prevAxisJson = extractAxis ? findAxisJson(prevSceneJson) : null;
  const nextAxisJson = extractAxis ? findAxisJson(nextSceneJson) : null;
  const axisChanged = extractAxis && !areJsonValuesEqual(prevAxisJson, nextAxisJson);

  return {
    compatible: true,
    changed: changed || axisChanged,
    topologyChanged,
    axisChanged,
    axisJson: nextAxisJson,
    removedUuids
  };
}
