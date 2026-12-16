import { Object3D } from 'three';

/** A registered hit-test result, including the optional instance index. */
export type RegisteredSceneObject<T> = {
  sceneObject: Object3D;
  jsonObject: T;
  instanceId?: number;
};

export interface SceneObjectRegistry<T> {
  reset(): void;
  registerObject(hostObject: Object3D, jsonObject: T): void;
  getClickableObjects(): Object3D[];
  getSphereObjects(): Object3D[];
  getTooltipObjects(): Object3D[];
  getInteractiveObjects(): Object3D[];
  /**
   * Resolves a hit object to its registered scene object and preserves the
   * `InstancedMesh` instance index when one was provided by raycasting.
   */
  getParentObject(object: Object3D, instanceId?: number): RegisteredSceneObject<T> | null;
  /**
   * Resolves a hit sphere mesh to its registered sphere host object even if the
   * scene JSON did not mark `clickable: true` (used by interactive measurement mode).
   */
  getSphereParentObject(object: Object3D, instanceId?: number): RegisteredSceneObject<T> | null;
}

export function createSceneObjectRegistry<T>(): SceneObjectRegistry<T> {
  const clickableObjects: Object3D[] = [];
  const sphereObjects: Object3D[] = [];
  const tooltipObjects: Object3D[] = [];
  const interactiveObjects: Object3D[] = [];
  let objectDictionary: Record<number, T> = {};
  let sphereObjectDictionary: Record<number, T> = {};

  const findRegisteredParent = (
    object: Object3D,
    dictionary: Record<number, T>,
    instanceId?: number
  ): RegisteredSceneObject<T> | null => {
    if (!object.parent || !object.parent.visible || !object.visible) {
      return null;
    }

    if (!dictionary[object.id]) {
      return findRegisteredParent(object.parent, dictionary, instanceId);
    }

    return { sceneObject: object, jsonObject: dictionary[object.id], instanceId };
  };

  return {
    reset() {
      clickableObjects.length = 0;
      sphereObjects.length = 0;
      tooltipObjects.length = 0;
      interactiveObjects.length = 0;
      objectDictionary = {};
      sphereObjectDictionary = {};
    },
    registerObject(hostObject, jsonObject) {
      const typedJson = jsonObject as Record<string, any>;

      if (typedJson.type === 'spheres') {
        sphereObjects.push(hostObject);
        sphereObjectDictionary[hostObject.id] = jsonObject;
      }

      if (typedJson.clickable) {
        clickableObjects.push(hostObject);
        objectDictionary[hostObject.id] = jsonObject;
      }

      if (typedJson.tooltip) {
        tooltipObjects.push(hostObject);
        objectDictionary[hostObject.id] = jsonObject;
      }

      // Pointer picking uses one deduplicated candidate list, while click and
      // tooltip behavior still retain their own semantic filters.
      if (typedJson.clickable || typedJson.tooltip) {
        interactiveObjects.push(hostObject);
      }
    },
    getClickableObjects() {
      return clickableObjects;
    },
    getSphereObjects() {
      return sphereObjects;
    },
    getTooltipObjects() {
      return tooltipObjects;
    },
    getInteractiveObjects() {
      return interactiveObjects;
    },
    getParentObject(object, instanceId) {
      return findRegisteredParent(object, objectDictionary, instanceId);
    },
    getSphereParentObject(object, instanceId) {
      return findRegisteredParent(object, sphereObjectDictionary, instanceId);
    }
  };
}
