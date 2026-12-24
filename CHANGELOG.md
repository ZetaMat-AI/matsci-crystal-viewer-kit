# Changelog

All notable changes to this package will be documented in this file.

## 0.6.2 - 2026-12-24

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(inset): render crisp camera-facing `a`, `b`, `c` (or custom `label`) WebGL sprites at inset axis arrow tips, centered at the axis origin with uniform spherical framing across orthogonal and non-orthogonal lattices
- feat(camera): add optional `target` and `worldUnitsPerPixel` to `CameraState` and `Scene.updateCamera()`, emit initial camera state after `setupCamera()` / `resetCamera()`, and preserve pan targets across controlled updates


## 0.6.1 - 2026-12-21

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix(tooltip): assign an explicit `.mcv-tooltip-positioner` stacking layer (`calc(var(--mcv-z-overlay, 1100) + 100)`) to `TooltipPrimitive.Positioner` so tooltips render cleanly above the scene toolbar, overflow flyout, settings panel, and fullscreen viewer modal
- fix(toolbar): place overflow flyout action tooltips below the flyout (`side="bottom"`) so they do not cover vertical toolbar icons above it


## 0.6.0 - 2026-12-19

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(scene): add opt-in incremental in-place scene graph reconciliation (`incrementalUpdate` / `Scene.addToScene(..., { incremental: true })`) to patch moved atoms, instanced bonds, and line geometry without full scene rebuilds or layout reflows
- feat(scene): add native `preserveCamera` prop and `SceneUpdateOptions` / `SceneUpdateResult` so live structure edits keep camera position, orientation, and zoom across data and settings updates
- feat(interaction): add `onObjectContextMenu` prop and `SceneContextMenuEvent` with drag-vs-tap right-click discrimination across macOS, Windows, and Linux without conflicting with right-drag panning
- perf(render): coalesce Orbit/Trackball control changes and incremental patches via `Scene.scheduleRender()` (`requestAnimationFrame`), skip hover raycasting while dragging, and reuse scratch math objects in `ThreeBuilder`
- fix(camera): align `camera.up` and controls target in `Scene.updateCamera()` and `applyOrthographicCameraFrame()` to prevent gimbal twist during orthogonal view alignment
- fix(tooltip): raise CSS2D label layer z-index above the toolbar, clamp active tooltips inside the viewport, and support multiline tooltip labels
- fix(memory): clear shared resource markers on cloned per-instance materials in `ThreeBuilder.makeMaterial()` so replaced materials are properly disposed


## 0.5.2 - 2026-12-16

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(scene): add `Scene.resetCamera()` and declarative `cameraResetTrigger` prop on `CrystalToolkitScene` so hosts can re-frame the camera without remounting the component or recreating the WebGL context
- fix(scene): coordinate simultaneous `data` + `settings` updates in a single `addToScene` pass (with `updateSettings(..., { deferRender: true })`), and automatically re-apply `toggleVisibility` after any settings-triggered scene rebuild
- fix(memory): clear active `tooltipHelper` hover target during `resetSceneStateForReplacement()` so replaced scene `Object3D` references are never retained until the next pointer event


## 0.5.1 - 2026-12-16

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(measurement): add a direct close (`×`) button in the top-right header of the built-in measurement HUD to exit measurement mode without reopening the toolbar
- fix(measurement): automatically clear active atom selections and pause `HighlightController` overlays when entering measurement mode so dimmed background atoms never expose solid halo artifacts (restoring highlights cleanly on exit)
- fix(measurement): clear transient hover tints before dimming captures/restores scene materials, clear hover before reading picked atom colors, and clear hover on canvas `mouseleave` so measured atoms immediately return to their true base color when exiting measurement mode


## 0.5.0 - 2026-12-16

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(measurement): add built-in interactive 3D bond length (2 atoms), bond angle (3 atoms), and dihedral torsion (4 atoms) measurement via `MeasurementController` without rebuilding the scene graph
- feat(measurement): support both zero-boilerplate built-in mode (`showMeasurementButton` with mode switcher, `keepMultiple` toggle, and live readout HUD) and controlled headless mode (`measurement`, `measurementAction`, `onMeasurementChange`, `showMeasurementPanel`), plus exported geometry helpers (`computeDistance`, `computeBondAngle`, `computeDihedralAngle`)
- feat(measurement): add double-rim silhouette atom highlights, 3D dashed cylinder rods, curved angle arc tubes, drag-click protection, and smart focus dimming (`dimUnselected`) that hides distracting coordination polyhedra while keeping measured atoms opaque
- feat(toolbar): add `toolbarOrder` for custom action ordering and `toolbarMaxVisible` to collapse overflow actions into a `…` button with a horizontal hover side flyout
- feat(icons): replace `lucide-react` dependency with built-in zero-dependency inline SVG icons and overridable `icons` toolbar slots
- fix(styles): fix overlapping dark border seams in the vertical toolbar, refine panel borders/radii and restrained slate color tokens, and unlock full-width/full-height rectangular viewport rendering with immediate orthographic camera aspect sync
- chore(build): migrate packaging and test runner to Vite+ (`vp pack` / Vitest 5) and add interactive Storybook demos for measurement and toolbar customization


## 0.4.1 - 2026-12-04

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix(export): auto-download PNG screenshots directly when `setProps` is not provided by the host (and add explicit `autoDownloadPng` prop for hosts using `setProps` for structure file exports)
- feat(export): add spinning `LoaderCircle` indicator on the toolbar camera button during async PNG/GLTF/GLB/USDZ exports and prevent duplicate clicks
- feat(export): add `onExportStatusChange` callback (`start` / `success` / `error`) and export `SceneExportStatusEvent` type from root, `./viewer`, and `./scene`


## 0.4.0 - 2026-12-04

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(exports): add modular subpath exports (`./viewer`, `./animation`, `./scene`, `./llms.txt`, `./scene-schema.json`) and AI Agent discovery assets (`llms.txt`, `llms-full.txt`, `scene-schema.json`, `rss.xml`)
- feat(three): widen `three` peer dependency compatibility to `>=0.163.0 <0.190.0` (verified with `three@0.163.0` and `three@0.187.0`), updating `inset-helper` and `USDZExporter` for Three.js r169+
- feat(scene): add incremental `Scene.updateSettings()` without scene rebuilds, `visibilitychange` auto-pause, cross-name scene replacement cleanup, and unified `SceneViewport` across static, animation, and phonon viewers
- perf(bundle): lazy-load `GLTFExporter`, `USDZExporter`, and `debug-helper`, remove `d3-color` and `svgtodatauri`, and eliminate per-frame selection indicator DOM allocations
- fix(memory): dispose `THREE.Line` / `LineSegments` / `Points` / `Sprite` resources in `disposeSceneHierarchy` and clean up replaced inset axes in `inset-helper` (verified 0-leak across 30x multi-layer crystal replacements)
- chore(storybook): upgrade Storybook to v11.0.2 with flatter showcase UI styling
- feat(benchmark): upgrade 30-round benchmark protocol with VSync-free `renderCpuMs`, unpolluted memory sampling, real-world crystal / `updateSettings` / `setHighlights` scenarios, and freshly measured Three.js r187 results


## 0.3.2 - 2026-12-03

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(scene): 支持通过可选 highlights prop 开启原子与场景对象的多点轮廓高亮，默认关闭且不重建场景与重置视角


## 0.3.1 - 2026-10-28

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix(scene): 坐标轴使用固定比例重建并隐藏 tooltip 箭头
- chore(release): 发布 v0.3.0
- feat!: migrate primitives from Radix UI to Base UI
- fix(选择框): 修复屏幕空间选择框尺寸跟随异常
- chore(release): 发布 v0.2.4
- fix(crystal-toolkit/scene): 修复inset轴恢复选择时使用已销毁对象的问题
- feat: 发布v0.2.3，优化晶体选择并新增多项功能
- feat(crystal-viewer): 新增实例化渲染与实例级选择，升级v0.2.2
- chore(package, README): 更新包元数据并修正README中文链接文本
- chore: add MIT license and Chinese README document
- fix(crystal-settings): 修复全局挂载的选择菜单交互时设置面板意外关闭的问题，改进滚动条可见性
- feat(benchmark): 完善基准测试体系，支持v2协议与旧版基线对比


## 0.3.0 - 2026-10-27

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat!: migrate primitives from Radix UI to Base UI
- fix(选择框): 修复屏幕空间选择框尺寸跟随异常
- chore(release): 发布 v0.2.4
- fix(crystal-toolkit/scene): 修复inset轴恢复选择时使用已销毁对象的问题
- feat: 发布v0.2.3，优化晶体选择并新增多项功能
- feat(crystal-viewer): 新增实例化渲染与实例级选择，升级v0.2.2
- chore(package, README): 更新包元数据并修正README中文链接文本
- chore: add MIT license and Chinese README document
- fix(crystal-settings): 修复全局挂载的选择菜单交互时设置面板意外关闭的问题，改进滚动条可见性
- feat(benchmark): 完善基准测试体系，支持v2协议与旧版基线对比


## 0.2.5 - 2026-10-07

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- Fix screen-space selection box sizing so it follows the selected atom or object.


## 0.2.4 - 2026-09-16

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- 修复场景重建后 inset 坐标轴仍引用已销毁对象的问题
- 修复在展示选中原子模式下取消选择后 inset 坐标轴异常变细的问题


## 0.2.3 - 2026-08-27

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- Improve stable crystal selection and preserve per-instance rendering colors.


## 0.2.2 - 2026-08-20

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- Instance-aware selection and hover highlighting
- Batched atom and bond rendering with preserved per-instance colors
- Public API documentation and viewer UI cleanup


## 0.2.1 - 2026-08-13

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix: keep the crystal settings panel open when a portaled Select menu is dismissed inside it; fix: improve settings-panel scrollbar visibility in light and dark themes


## 0.2.0 - 2026-08-13

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix: keep crystal settings panel stable around portaled select interactions


## 0.1.8 - 2026-08-13

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix: keep scene settings open while selecting from portaled menus


## 0.1.7 - 2026-08-13

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- Upgrade use-resize-observer to v10 for React 19 compatibility
- Use the v10 named resize observer hook export


## 0.1.6 - 2026-08-10

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- 批量渲染与交互性能优化；完善场景资源生命周期释放和多轮性能基准报告


## 0.1.5 - 2026-08-09

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- 新增性能基准页面和多轮对照测试数据


## 0.1.4 - 2026-08-07

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- Fix stale atom highlight when moving directly between atoms
- Coalesce camera state updates during interaction and skip duplicate updates


## 0.1.3 - 2026-08-06

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix(Scene): 修复隐藏轴 inset 时未重绘主视口的问题
- release: bump version to 0.1.2 and update changelog
- feat(crystal-toolkit): 实现正交相机自适应渲染宽高比的功能
- feat(crystal-toolkit): 新增场景导出的自定义文件名支持
- docs(readme): 完善README，添加英文文档、包使用说明与贡献指南
- docs: 整理项目文档，删除旧文档并更新主README与示例说明
- chore(config): 移除.npmrc配置文件并将其加入gitignore
- feat: 新增Storybook演示环境，完善项目文档与优化组件样式
- chore(crystal-viewer-kit): 发布v0.1.1版本
- feat(晶体可视化套件): 发布v0.1.0版本，完善核心功能与文档
- 修复(crystal-viewer): 解决全屏弹窗、场景重挂载问题并调整样式
- fix(crystal-viewer): 修复全屏弹窗与场景重挂载问题，调整面板与工具栏样式
- chore: 发布v0.0.3版本并更新变更日志
- feat: 初始化晶体结构查看器套件并发布v0.0.2


## 0.1.2 - 2026-08-05

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat(crystal-viewer): add adaptive orthographic camera projection for 4:3 embedded and fullscreen viewports


## 0.1.1 - 2026-06-24

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- optimize scene lifecycle to avoid fullscreen remounts and resize regressions
- reduce runtime render overhead with cached outline and shared geometry/material reuse
- remove legacy modal close background and align viewer control styling


## 0.1.0 - 2026-05-14

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- Documented architecture, API, usage, and styling in Chinese


## 0.0.5 - 2026-05-13

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix(crystal-viewer): 修复全屏弹窗与场景重挂载问题，调整面板与工具栏样式
- chore: 发布v0.0.3版本并更新变更日志
- feat: 初始化晶体结构查看器套件并发布v0.0.2


## 0.0.4 - 2026-05-13

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- fix: 修复 fullscreen overlay 和 scene remount 行为
- fix: 调整 settings panel 与 toolkit 样式覆盖


## 0.0.3 - 2026-05-12

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- feat: 初始化晶体结构查看器套件并发布v0.0.2


## 0.0.2 - 2026-05-11

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- 修复 style.css 出包后的样式资源路径
- 抽离后的晶体结构 Viewer 正式独立发布
- 补齐 themes 样式资产进入 tarball


## 0.0.1 - 2026-05-11

Package: `@zetamat-ai/matsci-crystal-viewer-kit`

- 初始版本发布
- 抽离晶体结构 Viewer 主路径
- 移除 legacy vis-network graph wrapper
