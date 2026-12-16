import { Object3D, Vector3 } from 'three';
import { WebGLRenderer } from 'three';
import type { TooltipController } from './tooltip-helper';

export const POINTER_CLASS = 'show-pointer';

export type SceneInteractionReference<T> =
  | {
      point: Vector3;
      hitObject?: Object3D;
      instanceId?: number;
      object: { sceneObject: Object3D; jsonObject: T; instanceId?: number } | null;
    }
  | null
  | undefined;

type CreateSceneInteractionControllerArgs<T> = {
  tooltipController: TooltipController;
  renderer: WebGLRenderer | unknown;
  domElement: HTMLElement;
  isMeasurementEnabled?: () => boolean;
  getClickableObjects: () => Object3D[];
  getInteractiveObjects: () => Object3D[];
  getClickedReference: (
    clientX: number,
    clientY: number,
    objectsToCheck: Object3D[]
  ) => SceneInteractionReference<T>;
  getIntersectedReferences: (
    clientX: number,
    clientY: number,
    objectsToCheck: Object3D[]
  ) => Array<NonNullable<SceneInteractionReference<T>>>;
  renderScene: () => void;
  onClickReference: (
    reference: SceneInteractionReference<T>,
    event: MouseEvent,
    meta?: { isDragClick: boolean }
  ) => void;
};

export interface SceneInteractionController {
  pointerDownListener: (event: Event) => void;
  mouseMoveListener: (event: Event) => void;
  mouseLeaveListener: () => void;
  clickListener: (event: Event) => void;
  getHoverPickingPasses(): number;
  dispose(): void;
}

const DRAG_CLICK_THRESHOLD_PX = 5;

export function createSceneInteractionController<T>({
  tooltipController,
  renderer,
  domElement,
  isMeasurementEnabled,
  getClickableObjects,
  getInteractiveObjects,
  getClickedReference,
  getIntersectedReferences,
  renderScene,
  onClickReference
}: CreateSceneInteractionControllerArgs<T>): SceneInteractionController {
  let pendingFrameId: number | undefined;
  let pendingPointerPosition: { x: number; y: number } | null = null;
  let pointerDownPosition: { x: number; y: number } | null = null;
  let hoverPickingPasses = 0;

  const updatePointerState = (isPointerVisible: boolean) => {
    if (isPointerVisible) {
      domElement.classList.add(POINTER_CLASS);
    } else {
      domElement.classList.remove(POINTER_CLASS);
    }
  };

  const processPointerMove = () => {
    pendingFrameId = undefined;
    const pointerPosition = pendingPointerPosition;
    pendingPointerPosition = null;
    if (!pointerPosition) {
      return;
    }

    const interactiveObjects = getInteractiveObjects();
    if (interactiveObjects.length === 0) {
      updatePointerState(false);
      tooltipController.hideTooltipIfNeeded() && renderScene();
      return;
    }

    hoverPickingPasses += 1;
    const references = getIntersectedReferences(
      pointerPosition.x,
      pointerPosition.y,
      interactiveObjects
    );
    const tooltipReference = references.find((reference) => {
      const jsonObject = reference.object?.jsonObject as Record<string, any> | undefined;
      return Boolean(jsonObject?.tooltip);
    });
    const measuring = Boolean(isMeasurementEnabled?.());
    const clickableReference = references.find((reference) => {
      const jsonObject = reference.object?.jsonObject as Record<string, any> | undefined;
      return measuring ? jsonObject?.type === 'spheres' : Boolean(jsonObject?.clickable);
    });
    const needsRender =
      tooltipReference?.object
        ? tooltipController.updateTooltip(
            tooltipReference.point,
            tooltipReference.object.jsonObject as Record<string, any>,
            tooltipReference.object.sceneObject,
            tooltipReference.object.instanceId
          )
        : tooltipController.hideTooltipIfNeeded();

    updatePointerState(Boolean(clickableReference?.object));
    needsRender && renderScene();
  };

  return {
    pointerDownListener(event) {
      const pointerEvent = event as MouseEvent;
      pointerDownPosition = { x: pointerEvent.clientX, y: pointerEvent.clientY };
    },
    mouseMoveListener(event) {
      const mouseEvent = event as MouseEvent;
      if (renderer instanceof WebGLRenderer || true) {
        pendingPointerPosition = { x: mouseEvent.offsetX, y: mouseEvent.offsetY };
        if (pendingFrameId === undefined) {
          pendingFrameId = requestAnimationFrame(processPointerMove);
        }
      } else {
        console.warn('No mousemove implementation for SVG');
      }
    },
    mouseLeaveListener() {
      if (pendingFrameId !== undefined) {
        cancelAnimationFrame(pendingFrameId);
        pendingFrameId = undefined;
      }
      pendingPointerPosition = null;
      updatePointerState(false);
      if (tooltipController.hideTooltipIfNeeded()) {
        renderScene();
      }
    },
    clickListener(event) {
      const mouseEvent = event as MouseEvent;
      const isDragClick =
        pointerDownPosition !== null &&
        Math.hypot(
          mouseEvent.clientX - pointerDownPosition.x,
          mouseEvent.clientY - pointerDownPosition.y
        ) > DRAG_CLICK_THRESHOLD_PX;
      pointerDownPosition = null;
      if (renderer instanceof WebGLRenderer || true) {
        const reference = getClickedReference(
          mouseEvent.offsetX,
          mouseEvent.offsetY,
          getClickableObjects()
        );
        onClickReference(reference, mouseEvent, { isDragClick });
      } else {
        console.warn('No implementation of click for SVG');
      }
    },
    getHoverPickingPasses() {
      return hoverPickingPasses;
    },
    dispose() {
      if (pendingFrameId !== undefined) {
        cancelAnimationFrame(pendingFrameId);
        pendingFrameId = undefined;
      }
      pendingPointerPosition = null;
      pointerDownPosition = null;
      updatePointerState(false);
    }
  };
}
