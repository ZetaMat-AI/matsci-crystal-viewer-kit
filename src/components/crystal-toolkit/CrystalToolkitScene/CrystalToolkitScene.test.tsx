import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WebGLRenderer } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CrystalToolkitScene } from './CrystalToolkitScene';
import { s2 as sceneData } from '../fixtures/simple-scene';
import { MOUNT_NODE_CLASS, Renderer } from '../scene/constants';
import Scene from '../scene/Scene';

const sceneApi = vi.hoisted(() => ({
  attachToMountNode: vi.fn(),
  resizeRendererToDisplaySize: vi.fn(),
  scheduleRendererResize: vi.fn(),
  isMainViewportConfigured: vi.fn(() => true),
  scheduleRender: vi.fn(),
  renderScene: vi.fn(),
  enableDebug: vi.fn(),
  addToScene: vi.fn(() => ({ mode: 'rebuilt', changed: true })),
  toggleVisibility: vi.fn(),
  setHighlights: vi.fn(),
  setMeasurement: vi.fn(),
  clearMeasurements: vi.fn(),
  removeMeasurement: vi.fn(),
  updateSettings: vi.fn(() => false),
  resetCamera: vi.fn(),
  updateInsetSettings: vi.fn(),
  updateCamera: vi.fn(),
  updateAnimationStyle: vi.fn(),
  updateTime: vi.fn(),
  removeListener: vi.fn(),
  animate: vi.fn(),
  onDestroy: vi.fn(),
}));

vi.mock('use-resize-observer', () => ({
  useResizeObserver: () => ({ width: 500, height: 500 }),
}));

vi.mock('../scene/download-event', () => ({
  subscribe: () => ({ unsubscribe: vi.fn() }),
}));

vi.mock('../scene/Scene', () => ({
  default: vi.fn(function MockScene() {
    const canvas = document.createElement('canvas');
    canvas.toDataURL = vi.fn(() => 'data:image/png;base64,mock');
    const mockRenderer = Object.assign(Object.create(WebGLRenderer.prototype), {
      domElement: canvas,
    });
    return {
      ...sceneApi,
      scene: {},
      renderer: mockRenderer,
      getRenderer: () => mockRenderer,
    };
  }),
}));

describe('CrystalToolkitScene', () => {
  beforeEach(() => {
    vi.mocked(Scene).mockClear();
    Object.values(sceneApi).forEach((spy) => spy.mockClear());
  });

  it('mounts and wires the scene runtime', async () => {
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    expect(container.querySelector(`.${MOUNT_NODE_CLASS}`)).not.toBeNull();
    expect(container.querySelector('.ms-scene-square')).not.toBeNull();
    expect(sceneApi.addToScene).toHaveBeenCalledWith(sceneData, true);
    expect(sceneApi.toggleVisibility).toHaveBeenCalled();
  });

  it('destroys the scene runtime on unmount', async () => {
    const { unmount } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());
    unmount();

    expect(sceneApi.onDestroy).toHaveBeenCalled();
  });

  it('does not fail when cleanup triggers destroy more than once', async () => {
    const { rerender, unmount } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    rerender(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={{ ...sceneData }}
        debug={false}
        toggleVisibility={{}}
      />
    );

    expect(() => unmount()).not.toThrow();
    expect(sceneApi.onDestroy).toHaveBeenCalled();
  });

  it('toggles the settings panel when children are provided', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      >
        <div>Settings Panel</div>
      </CrystalToolkitScene>
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const settingsButton = container.querySelector('[data-tooltip-id^="settings-"]') as HTMLButtonElement | null;
    expect(settingsButton).not.toBeNull();

    await user.click(settingsButton!);
    expect(container.querySelector('.ms-scene-settings-panel.ms-is-hidden')).toBeNull();

    const closeButton = container.querySelector('.ms-delete') as HTMLButtonElement | null;
    expect(closeButton).not.toBeNull();
    await user.click(closeButton!);

    expect(container.querySelector('.ms-scene-settings-panel.ms-is-hidden')).not.toBeNull();
  });

  it('keeps the settings panel open when its portaled select menu is clicked', async () => {
    const user = userEvent.setup();
    const menuId = 'settings-select-menu';
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      >
        <button type="button" aria-controls={menuId}>
          Settings select
        </button>
      </CrystalToolkitScene>
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const settingsButton = container.querySelector('[data-tooltip-id^="settings-"]') as HTMLButtonElement;
    await user.click(settingsButton);

    const portaledMenu = document.createElement('div');
    portaledMenu.id = menuId;
    portaledMenu.setAttribute('role', 'listbox');
    document.body.append(portaledMenu);

    await user.click(portaledMenu);

    expect(container.querySelector('.ms-scene-settings-panel.ms-is-hidden')).toBeNull();
    portaledMenu.remove();
  });

  it('keeps the settings panel open when a portaled select is dismissed inside it', async () => {
    const user = userEvent.setup();
    const menuId = 'dismissible-settings-select-menu';
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      >
        <div>
          <p>Settings title</p>
          <button type="button" aria-controls={menuId}>
            Settings select
          </button>
        </div>
      </CrystalToolkitScene>
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const settingsButton = container.querySelector('[data-tooltip-id^="settings-"]') as HTMLButtonElement;
    await user.click(settingsButton);

    const portaledMenu = document.createElement('div');
    portaledMenu.id = menuId;
    portaledMenu.setAttribute('role', 'listbox');
    document.body.append(portaledMenu);

    await user.click(screen.getByText('Settings title', { exact: true }));

    expect(container.querySelector('.ms-scene-settings-panel.ms-is-hidden')).toBeNull();
    portaledMenu.remove();
  });

  it('dismisses the settings panel for an outside pointer event', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      >
        <div>Settings Panel</div>
      </CrystalToolkitScene>
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const settingsButton = container.querySelector('[data-tooltip-id^="settings-"]') as HTMLButtonElement;
    await user.click(settingsButton);
    await user.click(document.body);

    expect(container.querySelector('.ms-scene-settings-panel.ms-is-hidden')).not.toBeNull();
  });

  it('emits legacy export callbacks through setProps', async () => {
    const user = userEvent.setup();
    const setProps = vi.fn();
    render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        setProps={setProps}
        fileOptions={['cif']}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    await user.click(document.querySelector('[data-tooltip-id^="export-"] button') as HTMLButtonElement);
    await user.click(await waitFor(async () => await document.body.querySelector('.ms-dropdown-item')) as any);

    expect(setProps).toHaveBeenCalledWith(
      expect.objectContaining({
        fileType: 'cif',
        fileTimestamp: expect.any(Number),
      })
    );
  });

  it('uses custom toolbar tooltip texts when provided', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        showImageButton={false}
        showExportButton={false}
        texts={{ enterFullScreen: 'Enter immersive mode' }}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const expandButton = container.querySelector('.ms-button') as HTMLButtonElement | null;
    expect(expandButton).not.toBeNull();

    await user.hover(expandButton!);

    expect((await screen.findAllByText('Enter immersive mode')).length).toBeGreaterThan(0);
  });

  it('forwards opt-in highlights prop to scene runtime', async () => {
    const highlights = { siteIndices: [0, 2] };
    const { rerender } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());
    expect(sceneApi.setHighlights).toHaveBeenCalledWith(undefined);

    rerender(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        highlights={highlights}
      />
    );

    expect(sceneApi.setHighlights).toHaveBeenLastCalledWith(highlights);
  });

  it('updates settings incrementally without rebuilding the scene on inline objects', async () => {
    const { rerender } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG, background: '#ffffff' }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());
    expect(sceneApi.addToScene).toHaveBeenCalledTimes(1);

    rerender(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG, background: '#0f172a' }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    expect(sceneApi.updateSettings).toHaveBeenCalledWith({
      renderer: Renderer.SVG,
      background: '#0f172a',
    });
    expect(sceneApi.addToScene).toHaveBeenCalledTimes(1);
  });

  it('re-applies toggleVisibility after a settings rebuild and supports declarative cameraResetTrigger without remounting', async () => {
    sceneApi.updateSettings.mockReturnValueOnce(true);
    const { rerender } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG, sphereScale: 1 }}
        data={sceneData}
        debug={false}
        toggleVisibility={{ bonds: 0 }}
        cameraResetTrigger={0}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalledTimes(1));
    expect(sceneApi.addToScene).toHaveBeenCalledTimes(1);
    expect(sceneApi.resetCamera).not.toHaveBeenCalled();

    const visibilityCallsBefore = sceneApi.toggleVisibility.mock.calls.length;
    rerender(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG, sphereScale: 1.4 }}
        data={sceneData}
        debug={false}
        toggleVisibility={{ bonds: 0 }}
        cameraResetTrigger={0}
      />
    );

    expect(Scene).toHaveBeenCalledTimes(1);
    expect(sceneApi.addToScene).toHaveBeenCalledTimes(2);
    expect(sceneApi.toggleVisibility.mock.calls.length).toBeGreaterThan(visibilityCallsBefore);
    expect(sceneApi.toggleVisibility).toHaveBeenLastCalledWith({ bonds: 0 });

    rerender(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG, sphereScale: 1.4 }}
        data={sceneData}
        debug={false}
        toggleVisibility={{ bonds: 0 }}
        cameraResetTrigger={1}
      />
    );

    expect(Scene).toHaveBeenCalledTimes(1);
    expect(sceneApi.resetCamera).toHaveBeenCalledTimes(1);
  });

  it('supports custom toolbarOrder and collapses extra actions into the hover overflow flyout', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        fileOptions={['CIF']}
        showMeasurementButton
        toolbarOrder={['measurement', 'resetCamera', 'expand', 'captureImage', 'exportFile']}
        toolbarMaxVisible={2}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const toolbar = container.querySelector('[data-slot="toolbar"]') as HTMLElement;
    expect(toolbar).not.toBeNull();

    // Main vertical toolbar renders the first 2 ordered actions + the `...` overflow button.
    const primaryActionNodes = Array.from(toolbar.children)
      .filter((child) => !child.matches('[data-slot="toolbar-overflow"]'))
      .map((child) =>
        child.getAttribute('data-toolbar-action') ??
        child.querySelector('[data-toolbar-action]')?.getAttribute('data-toolbar-action')
      );
    expect(primaryActionNodes).toEqual(['measurement', 'resetCamera']);

    const overflowContainer = toolbar.querySelector('[data-slot="toolbar-overflow"]') as HTMLElement;
    const overflowPanel = toolbar.querySelector(
      '[data-slot="toolbar-overflow-panel"]'
    ) as HTMLElement;
    expect(overflowContainer).not.toBeNull();
    expect(overflowPanel).not.toBeNull();
    expect(overflowPanel.classList.contains('ms-is-open')).toBe(false);

    const overflowActionNodes = Array.from(overflowPanel.children).map(
      (child) =>
        child.getAttribute('data-toolbar-action') ??
        child.querySelector('[data-toolbar-action]')?.getAttribute('data-toolbar-action')
    );
    expect(overflowActionNodes).toEqual(['expand', 'captureImage', 'exportFile']);

    // Hovering over the `...` trigger opens the side flyout.
    const moreButton = overflowContainer.querySelector(
      '[data-toolbar-action="more"]'
    ) as HTMLButtonElement;
    await user.hover(moreButton);
    expect(overflowPanel.classList.contains('ms-is-open')).toBe(true);
  });

  it('toggles keepMultiple inside the built-in measurement toolbar HUD', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        showMeasurementButton
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const measureButton = container.querySelector(
      '[data-toolbar-action="measurement"]'
    ) as HTMLButtonElement;
    expect(measureButton).not.toBeNull();
    await user.click(measureButton);

    const keepMultipleButton = container.querySelector(
      '[data-measurement-control="keep-multiple"]'
    ) as HTMLButtonElement;
    expect(keepMultipleButton).not.toBeNull();
    expect(keepMultipleButton.getAttribute('aria-pressed')).toBe('false');

    await user.click(keepMultipleButton);
    expect(keepMultipleButton.getAttribute('aria-pressed')).toBe('true');
    expect(sceneApi.setMeasurement).toHaveBeenLastCalledWith(
      expect.objectContaining({
        enabled: true,
        mode: 'distance',
        keepMultiple: true,
      }),
      expect.any(Function)
    );

    const closeButton = container.querySelector(
      '[data-measurement-control="close"]'
    ) as HTMLButtonElement;
    expect(closeButton).not.toBeNull();

    await user.click(closeButton);
    expect(container.querySelector('[data-slot="measurement-panel"]')).toBeNull();
    expect(sceneApi.setMeasurement).toHaveBeenLastCalledWith(
      expect.objectContaining({
        enabled: false,
      }),
      expect.any(Function)
    );
  });

  it('hides the custom export button when no fileOptions are provided', async () => {
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());
    expect(container.querySelector('[data-tooltip-id^="export-"]')).toBeNull();
  });

  it('does not duplicate the html id on both wrapper and inner mount node', async () => {
    const { container } = render(
      <CrystalToolkitScene
        id="unique-viewer-id"
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());
    expect(container.querySelectorAll('#unique-viewer-id')).toHaveLength(1);
  });

  it('auto-downloads PNG and emits export status events when setProps is omitted', async () => {
    const user = userEvent.setup();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const onExportStatusChange = vi.fn();

    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        exportFilePrefix="MoS2"
        onExportStatusChange={onExportStatusChange}
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    const dropdownButton = container.querySelector('.ms-dropdown .ms-button') as HTMLButtonElement;
    expect(dropdownButton).not.toBeNull();
    await user.click(dropdownButton);

    const pngItem = await screen.findByText('Screenshot (PNG)');
    await user.click(pngItem);

    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
    expect(onExportStatusChange).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'start', filetype: 'png', filename: 'MoS2_scene.png' })
    );
    expect(onExportStatusChange).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'success', filetype: 'png', filename: 'MoS2_scene.png' })
    );

    clickSpy.mockRestore();
  });

  it('allows overriding toolbar icons while keeping built-in defaults for omitted slots', async () => {
    const { container } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        icons={{
          enterFullScreen: <span data-testid="custom-expand-icon">FS</span>,
          settings: <span data-testid="custom-settings-icon">CFG</span>,
        }}
      >
        <div>Settings Panel</div>
      </CrystalToolkitScene>
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());

    expect(screen.getByTestId('custom-expand-icon')).toBeInTheDocument();
    expect(screen.getByTestId('custom-settings-icon')).toBeInTheDocument();
    // Non-overridden buttons still render built-in inline SVG icons
    expect(container.querySelectorAll('svg.mcv-icon').length).toBeGreaterThanOrEqual(2);
  });

  it('uses incremental in-place updates and rAF coalescing without layout reflow when incrementalUpdate and preserveCamera are enabled', async () => {
    const { rerender } = render(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={sceneData}
        debug={false}
        toggleVisibility={{}}
        incrementalUpdate
        preserveCamera
      />
    );

    await waitFor(() => expect(Scene).toHaveBeenCalled());
    // Initial mount uses full build + initial camera framing.
    expect(sceneApi.addToScene).toHaveBeenCalledWith(sceneData, true);

    sceneApi.addToScene.mockReturnValueOnce({ mode: 'patched', changed: true });
    sceneApi.resizeRendererToDisplaySize.mockClear();
    sceneApi.renderScene.mockClear();
    sceneApi.scheduleRender.mockClear();

    const updatedData = { ...sceneData };
    rerender(
      <CrystalToolkitScene
        sceneSize={500}
        settings={{ renderer: Renderer.SVG }}
        data={updatedData}
        debug={false}
        toggleVisibility={{}}
        incrementalUpdate
        preserveCamera
      />
    );

    expect(sceneApi.addToScene).toHaveBeenLastCalledWith(updatedData, true, {
      incremental: true,
      preserveCamera: true,
    });
    expect(sceneApi.resizeRendererToDisplaySize).not.toHaveBeenCalled();
    expect(sceneApi.renderScene).not.toHaveBeenCalled();
    expect(sceneApi.scheduleRender).toHaveBeenCalledTimes(1);
  });
});
