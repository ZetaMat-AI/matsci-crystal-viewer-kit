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
  hasContextMenuHandler?: () => boolean;
  onContextMenuReference?: (
    reference: SceneInteractionReference<T>,
    event: MouseEvent,
    local: { offsetX: number; offsetY: number }
  ) => void;
};

export interface SceneInteractionController {
  pointerDownListener: (event: Event) => void;
  pointerUpListener: (event: Event) => void;
  pointerCancelListener: () => void;
  mouseMoveListener: (event: Event) => void;
  mouseLeaveListener: () => void;
  clickListener: (event: Event) => void;
  contextMenuListener: (event: Event) => void;
  getHoverPickingPasses(): number;
  dispose(): void;
}

const DRAG_CLICK_THRESHOLD_PX = 5;
const RIGHT_UP_CONTEXTMENU_SUPPRESS_MS = 120;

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
  onClickReference,
  hasContextMenuHandler,
  onContextMenuReference
}: CreateSceneInteractionControllerArgs<T>): SceneInteractionController {
  let pendingFrameId: number | undefined;
  let pendingPointerPosition: { x: number; y: number } | null = null;
  let pointerDownPosition: { x: number; y: number } | null = null;
  let rightPointerDown: { x: number; y: number; maxDrag: number } | null = null;
  let lastRightPointerUpAt = -Infinity;
  let hoverPickingPasses = 0;

  const getLocalCoordinates = (mouseEvent: MouseEvent) => {
    if (
      mouseEvent.target === domElement &&
      typeof mouseEvent.offsetX === 'number' &&
      typeof mouseEvent.offsetY === 'number'
    ) {
      return { offsetX: mouseEvent.offsetX, offsetY: mouseEvent.offsetY };
    }
    const rect = domElement.getBoundingClientRect();
    return {
      offsetX: mouseEvent.clientX - rect.left,
      offsetY: mouseEvent.clientY - rect.top
    };
  };

  const emitContextMenu = (mouseEvent: MouseEvent) => {
    if (!onContextMenuReference || !hasContextMenuHandler?.()) {
      return;
    }
    const local = getLocalCoordinates(mouseEvent);
    const reference = getClickedReference(local.offsetX, local.offsetY, getClickableObjects());
    onContextMenuReference(reference, mouseEvent, local);
  };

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
      if (pointerEvent.button === 2) {
        rightPointerDown = { x: pointerEvent.clientX, y: pointerEvent.clientY, maxDrag: 0 };
      }
    },
    pointerUpListener(event) {
      const pointerEvent = event as MouseEvent;
      if (pointerEvent.button !== 2 || !rightPointerDown) {
        return;
      }
      const finalDistance = Math.hypot(
        pointerEvent.clientX - rightPointerDown.x,
        pointerEvent.clientY - rightPointerDown.y
      );
      const isDrag =
        rightPointerDown.maxDrag > DRAG_CLICK_THRESHOLD_PX ||
        finalDistance > DRAG_CLICK_THRESHOLD_PX;
      rightPointerDown = null;
      lastRightPointerUpAt = performance.now();
      if (!isDrag) {
        emitContextMenu(pointerEvent);
      }
    },
    pointerCancelListener() {
      pointerDownPosition = null;
      rightPointerDown = null;
    },
    mouseMoveListener(event) {
      const mouseEvent = event as MouseEvent;
      if (rightPointerDown) {
        const dragDistance = Math.hypot(
          mouseEvent.clientX - rightPointerDown.x,
          mouseEvent.clientY - rightPointerDown.y
        );
        if (dragDistance > rightPointerDown.maxDrag) {
          rightPointerDown.maxDrag = dragDistance;
        }
      }
      // Skip expensive hover raycasting while orbiting or panning with a mouse button held.
      if (typeof mouseEvent.buttons === 'number' && mouseEvent.buttons !== 0) {
        if (pendingFrameId !== undefined) {
          cancelAnimationFrame(pendingFrameId);
          pendingFrameId = undefined;
        }
        pendingPointerPosition = null;
        if (tooltipController.hideTooltipIfNeeded()) {
          renderScene();
        }
        return;
      }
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
    contextMenuListener(event) {
      if (!hasContextMenuHandler?.()) {
        return;
      }
      const mouseEvent = event as MouseEvent;
      mouseEvent.preventDefault();
      // On macOS, contextmenu fires on mousedown before any drag occurs; wait for pointerup.
      // On Windows/Linux, contextmenu fires right after pointerup; avoid double-firing.
      if (
        rightPointerDown !== null ||
        performance.now() - lastRightPointerUpAt < RIGHT_UP_CONTEXTMENU_SUPPRESS_MS
      ) {
        return;
      }
      emitContextMenu(mouseEvent);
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
      rightPointerDown = null;
      updatePointerState(false);
    }
  };
}
