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
  updateObject(hostObject: Object3D, prevJsonObject: T, nextJsonObject: T): void;
  unregisterObject(hostObject: Object3D): void;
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

function removeFromList(list: Object3D[], target: Object3D) {
  const index = list.indexOf(target);
  if (index !== -1) {
    list.splice(index, 1);
  }
}

function addIfMissing(list: Object3D[], target: Object3D) {
  if (!list.includes(target)) {
    list.push(target);
  }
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
    updateObject(hostObject, prevJsonObject, nextJsonObject) {
      const prevTyped = prevJsonObject as Record<string, any>;
      const nextTyped = nextJsonObject as Record<string, any>;

      const prevClickable = Boolean(prevTyped.clickable);
      const nextClickable = Boolean(nextTyped.clickable);
      const prevTooltip = Boolean(prevTyped.tooltip);
      const nextTooltip = Boolean(nextTyped.tooltip);

      if (
        prevTyped.type === nextTyped.type &&
        prevClickable === nextClickable &&
        prevTooltip === nextTooltip
      ) {
        if (nextTyped.type === 'spheres') {
          sphereObjectDictionary[hostObject.id] = nextJsonObject;
        }
        if (nextClickable || nextTooltip) {
          objectDictionary[hostObject.id] = nextJsonObject;
        }
        return;
      }

      if (nextTyped.type === 'spheres') {
        if (prevTyped.type !== 'spheres') {
          addIfMissing(sphereObjects, hostObject);
        }
        sphereObjectDictionary[hostObject.id] = nextJsonObject;
      } else if (prevTyped.type === 'spheres') {
        removeFromList(sphereObjects, hostObject);
        delete sphereObjectDictionary[hostObject.id];
      }

      if (prevClickable !== nextClickable) {
        if (nextClickable) {
          addIfMissing(clickableObjects, hostObject);
        } else {
          removeFromList(clickableObjects, hostObject);
        }
      }

      if (prevTooltip !== nextTooltip) {
        if (nextTooltip) {
          addIfMissing(tooltipObjects, hostObject);
        } else {
          removeFromList(tooltipObjects, hostObject);
        }
      }

      const prevInteractive = prevClickable || prevTooltip;
      const nextInteractive = nextClickable || nextTooltip;
      if (prevInteractive !== nextInteractive) {
        if (nextInteractive) {
          addIfMissing(interactiveObjects, hostObject);
        } else {
          removeFromList(interactiveObjects, hostObject);
        }
      }

      if (nextInteractive) {
        objectDictionary[hostObject.id] = nextJsonObject;
      } else if (prevInteractive) {
        delete objectDictionary[hostObject.id];
      }
    },
    unregisterObject(hostObject) {
      if (sphereObjectDictionary[hostObject.id] !== undefined) {
        removeFromList(sphereObjects, hostObject);
        delete sphereObjectDictionary[hostObject.id];
      }
      if (objectDictionary[hostObject.id] !== undefined) {
        removeFromList(clickableObjects, hostObject);
        removeFromList(tooltipObjects, hostObject);
        removeFromList(interactiveObjects, hostObject);
        delete objectDictionary[hostObject.id];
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
