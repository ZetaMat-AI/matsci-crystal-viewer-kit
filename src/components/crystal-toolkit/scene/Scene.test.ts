import { describe, expect, it, vi } from 'vitest';
import Scene from './Scene';
import { ScenePosition } from './inset-helper';

describe('Scene inset settings', () => {
  it('redraws the scene when hiding the orientation inset', () => {
    const scene = Object.create(Scene.prototype) as Scene;
    const updateViewportsize = vi.fn();
    const renderScene = vi.spyOn(scene, 'renderScene').mockImplementation(() => undefined);

    Object.assign(scene as object, {
      axis: {},
      inset: { updateViewportsize }
    });

    scene.updateInsetSettings(96, 12, ScenePosition.HIDDEN);

    expect(updateViewportsize).toHaveBeenCalledWith(96, 12);
    expect(renderScene).toHaveBeenCalledOnce();
  });

  it('keeps the inset axis current when restoring a selection after replacing the scene', () => {
    const scene = Object.create(Scene.prototype) as Scene;
    const axis = {};
    const axisJson = { name: 'axes' };
    const setAxis = vi.fn();
    const showAxis = vi.fn();

    Object.assign(scene as object, {
      axis,
      axisJson,
      inset: { setAxis, showAxis },
      selectionController: { hasOutlineChildren: () => true }
    });

    (scene as any).syncInsetWithCurrentScene();

    expect(setAxis).toHaveBeenCalledWith(axis, axisJson);
    expect(showAxis).not.toHaveBeenCalled();
  });

  it('coalesces multiple scheduleRender calls into one requestAnimationFrame render and cancels on synchronous renderScene', () => {
    const callbacks: FrameRequestCallback[] = [];
    const rafSpy = vi
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        callbacks.push(cb);
        return callbacks.length;
      });
    const cafSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);

    const scene = Object.create(Scene.prototype) as Scene;
    const renderSpy = vi.spyOn(scene, 'renderScene').mockImplementation(() => {
      (scene as any).clearPendingRender();
    });

    Object.assign(scene as object, {
      destroyed: false,
      renderer: {},
      camera: {},
      scene: {},
      frameId: undefined,
      pendingRenderFrameId: undefined
    });

    scene.scheduleRender();
    scene.scheduleRender();
    scene.scheduleRender();

    expect(rafSpy).toHaveBeenCalledTimes(1);
    expect(renderSpy).not.toHaveBeenCalled();

    // Firing the queued frame renders once.
    callbacks[0](16);
    expect(renderSpy).toHaveBeenCalledTimes(1);

    // Scheduling again and calling renderScene synchronously cancels the queued frame.
    scene.scheduleRender();
    expect(rafSpy).toHaveBeenCalledTimes(2);
    scene.renderScene();
    expect(cafSpy).toHaveBeenCalledWith(2);

    rafSpy.mockRestore();
    cafSpy.mockRestore();
  });
});
