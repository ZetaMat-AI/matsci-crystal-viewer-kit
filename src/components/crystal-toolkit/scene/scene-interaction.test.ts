import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createSceneInteractionController } from './scene-interaction';

function createMouseLikeEvent(
  domElement: HTMLElement,
  props: {
    button?: number;
    buttons?: number;
    clientX?: number;
    clientY?: number;
    offsetX?: number;
    offsetY?: number;
  }
) {
  const preventDefault = vi.fn();
  const event = {
    button: props.button ?? 0,
    buttons: props.buttons ?? 0,
    clientX: props.clientX ?? 0,
    clientY: props.clientY ?? 0,
    offsetX: props.offsetX ?? props.clientX ?? 0,
    offsetY: props.offsetY ?? props.clientY ?? 0,
    target: domElement,
    preventDefault
  };
  return event as unknown as MouseEvent & { preventDefault: ReturnType<typeof vi.fn> };
}

function createHarness(hasHandler = true) {
  const domElement = document.createElement('canvas');
  vi.spyOn(domElement, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 400,
    bottom: 300,
    width: 400,
    height: 300,
    x: 0,
    y: 0,
    toJSON: () => ({})
  });
  const sphere = new THREE.Object3D();
  const hitRef = {
    point: new THREE.Vector3(),
    object: {
      sceneObject: sphere,
      jsonObject: { type: 'spheres', atomNumber: 3, atomElement: 'Mo' }
    }
  };
  const onClickReference = vi.fn();
  const onContextMenuReference = vi.fn();
  const getClickedReference = vi.fn().mockReturnValue(hitRef);

  const controller = createSceneInteractionController({
    tooltipController: {
      tooltip: {} as any,
      isVisible: () => false,
      updateTooltip: () => false,
      hideTooltipIfNeeded: () => false
    },
    renderer: {},
    domElement,
    getClickableObjects: () => [sphere],
    getInteractiveObjects: () => [sphere],
    getClickedReference,
    getIntersectedReferences: () => [],
    renderScene: vi.fn(),
    onClickReference,
    hasContextMenuHandler: () => hasHandler,
    onContextMenuReference
  });

  return { controller, domElement, hitRef, onContextMenuReference, getClickedReference };
}

describe('createSceneInteractionController context menu', () => {
  it('fires onContextMenuReference once on macOS right-click tap (contextmenu on mousedown)', () => {
    const { controller, domElement, hitRef, onContextMenuReference } = createHarness();
    const down = createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 120, clientY: 80 });
    const ctx = createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 120, clientY: 80 });
    const up = createMouseLikeEvent(domElement, { button: 2, buttons: 0, clientX: 121, clientY: 81 });

    controller.pointerDownListener(down);
    controller.contextMenuListener(ctx);
    expect(ctx.preventDefault).toHaveBeenCalledOnce();
    expect(onContextMenuReference).not.toHaveBeenCalled();

    controller.pointerUpListener(up);
    expect(onContextMenuReference).toHaveBeenCalledOnce();
    expect(onContextMenuReference).toHaveBeenCalledWith(hitRef, up, { offsetX: 121, offsetY: 81 });
  });

  it('suppresses context menu on right-drag pan even if cursor returns near start', () => {
    const { controller, domElement, onContextMenuReference } = createHarness();
    controller.pointerDownListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 100, clientY: 100 })
    );
    controller.contextMenuListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 100, clientY: 100 })
    );
    controller.mouseMoveListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 140, clientY: 100 })
    );
    controller.pointerUpListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 0, clientX: 101, clientY: 100 })
    );

    expect(onContextMenuReference).not.toHaveBeenCalled();
  });

  it('does not double-fire on Windows/Linux where contextmenu arrives after pointerup', () => {
    const { controller, domElement, onContextMenuReference } = createHarness();
    controller.pointerDownListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 90, clientY: 60 })
    );
    controller.pointerUpListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 0, clientX: 90, clientY: 60 })
    );
    const ctx = createMouseLikeEvent(domElement, { button: 2, buttons: 0, clientX: 90, clientY: 60 });
    controller.contextMenuListener(ctx);

    expect(ctx.preventDefault).toHaveBeenCalledOnce();
    expect(onContextMenuReference).toHaveBeenCalledOnce();
  });

  it('handles direct contextmenu events (e.g. Ctrl+Click) when no right pointerdown occurred', () => {
    const { controller, domElement, hitRef, onContextMenuReference } = createHarness();
    const ctx = createMouseLikeEvent(domElement, { button: 0, buttons: 0, clientX: 50, clientY: 40 });
    controller.contextMenuListener(ctx);

    expect(ctx.preventDefault).toHaveBeenCalledOnce();
    expect(onContextMenuReference).toHaveBeenCalledOnce();
    expect(onContextMenuReference).toHaveBeenCalledWith(hitRef, ctx, { offsetX: 50, offsetY: 40 });
  });

  it('does not raycast when no context menu handler is registered', () => {
    const { controller, domElement, onContextMenuReference, getClickedReference } = createHarness(false);
    controller.pointerDownListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 2, clientX: 50, clientY: 40 })
    );
    controller.pointerUpListener(
      createMouseLikeEvent(domElement, { button: 2, buttons: 0, clientX: 50, clientY: 40 })
    );

    expect(getClickedReference).not.toHaveBeenCalled();
    expect(onContextMenuReference).not.toHaveBeenCalled();
  });
});
