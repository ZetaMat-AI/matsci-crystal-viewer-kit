# @zetamat-ai/matsci-crystal-viewer-kit

[English](./README.md) | [中文](./README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-crystal-viewer-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-crystal-viewer-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785.svg)](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.zh-CN.md)

面向材料科学应用的现代 **React + Three.js** 3D 晶体结构与声子动画查看器。提供数据驱动的 `Scene JSON` 渲染运行时、实例化几何批处理、可插拔工具栏与设置/图例面板槽位，以及 PNG 与 3D 模型导出能力。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-crystal-viewer-kit/
- **AI Agent 资源**：[llms.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms-full.txt) · [scene-schema.json](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/scene-schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/rss.xml)

![交互式晶体结构可视化](./src/stories/assets/crystal-structure-viewer.png)

## 核心特性

- **数据驱动的 `Scene JSON` 图元渲染**：原生支持 `spheres`、`cylinders`、`lines`、`arrows`、`convex` 多面体、`surface`、`labels`、`ellipsoids` 与 `bezier`，不绑定 CIF 解析或具体后端接口。
- **静态、轨迹与声子动画**：内置 `CrystalToolkitScene`、`CrystalToolkitAnimationScene`（滑块/播放）与 `PhononAnimationScene`，共享统一生命周期与相机控制链路。
- **实例化批处理与精确拾取**：符合条件的静态原子与化学键自动合并至 `THREE.InstancedMesh`（10,000 原子 draw calls 从 `10,000 → 1`），同时支持单选/多选、按需高亮描边、Tooltip 与坐标轴小窗。
- **可插拔工具栏、面板槽位与导出**：零外部图标依赖的内联 SVG 工具栏（支持 `icons`/`texts` 覆写）、通过 `children` 挂载宿主设置/图例面板、全屏切换复用现有 WebGL 上下文不重建，支持 `PNG` 及按需加载 `GLTF`/`GLB`/`USDZ` 与宿主 `fileOptions` 导出。
- **作用域 CSS 与按需子路径**：零 Less 构建依赖的作用域样式表，提供 `/viewer`、`/animation`、`/scene` 精细子路径入口。

## 安装

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit three
```

Peer 依赖：`react >=18 <20`、`react-dom >=18 <20`、`three >=0.163.0 <0.190.0`。

在应用入口引入一次作用域样式表：

```ts
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';
```

## 快速开始

```tsx
import {
  CameraContextProvider,
  CrystalToolkitScene,
} from '@zetamat-ai/matsci-crystal-viewer-kit';
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';

export function StructureViewer({ sceneJson }: { sceneJson: unknown }) {
  return (
    <CameraContextProvider>
      <CrystalToolkitScene
        data={sceneJson}
        sceneSize={480}
        settings={{
          renderer: 'webgl',
          background: '#ffffff',
          staticScene: true,
          antialias: true,
          defaultZoom: 1,
          secondaryObjectView: true,
          sphereMode: 'instanced',
          cylinderMode: 'instanced',
          selectionMode: 'instance',
        }}
        showControls
        showExpandButton
        showImageButton
        showExportButton
        showPositionButton
        onObjectClicked={(objects) => console.log(objects)}
      />
    </CameraContextProvider>
  );
}
```

`CameraContextProvider` 为可选项，未包裹时组件自动使用内部相机状态。

## 子路径导出与常用 Props

| 子路径 | 主要内容 |
| --- | --- |
| `@zetamat-ai/matsci-crystal-viewer-kit` | 完整根导出（`CrystalToolkitScene`、`CrystalToolkitAnimationScene`、`PhononAnimationScene`、`CameraContextProvider`、`Scene`、`Download`） |
| `@zetamat-ai/matsci-crystal-viewer-kit/viewer` | 仅静态晶体查看器（`CrystalToolkitScene`、`CameraContextProvider`、高亮与文本类型） |
| `@zetamat-ai/matsci-crystal-viewer-kit/animation` | 轨迹与声子动画查看器（`CrystalToolkitAnimationScene`、`PhononAnimationScene`） |
| `@zetamat-ai/matsci-crystal-viewer-kit/scene` | 框架无关 Three.js `Scene` 引擎与导出辅助函数 |
| `@zetamat-ai/matsci-crystal-viewer-kit/style.css` | 作用域组件样式表 |
| `@zetamat-ai/matsci-crystal-viewer-kit/llms.txt` & `./scene-schema.json` | 内置 LLM 集成文档与 Scene JSON Schema |

常用组件 Props：

- **渲染**：`data`（`Scene JSON`）、`settings`、`sceneSize`、`toggleVisibility`、`highlights`
- **交互与工具栏**：`showControls`、`showExpandButton`、`showImageButton`、`showExportButton`、`showPositionButton`、`animation`（`'play' | 'none' | 'slider'`）
- **导出与事件**：`imageRequest`、`imageType`、`fileOptions`、`autoDownloadPng`、`exportFilePrefix`、`exportFileNames`、`onExportStatusChange`、`onObjectClicked`
- **定制扩展**：`children`（第 1 个子节点挂载至设置面板，第 2 个挂载至图例面板）、`texts`、`icons`（`Partial<CrystalToolkitSceneIcons>`）、`className`

## 实例化渲染与选中模式配置

| 配置项 | 可选值 | 默认值 | 行为说明 |
| --- | --- | --- | --- |
| `sphereMode` | `'instanced' \| 'individual'` | `'instanced'` | 符合条件的静态球体合批至单个 `THREE.InstancedMesh`（不兼容对象自动安全回退）。 |
| `cylinderMode` | `'instanced' \| 'individual'` | `'instanced'` | 符合条件的静态化学键圆柱段合批至单个 `THREE.InstancedMesh`。 |
| `selectionMode` | `'object' \| 'instance'` | `'object'` | `'object'` 整组高亮；`'instance'` 按命中 `instanceId` 仅高亮单个原子/键。 |

`onObjectClicked` 始终返回原始 `Scene JSON` 对象数组，完全向后兼容。完整配置矩阵、类型导出与迁移示例详见 [docs/public-api.zh-CN.md](./docs/public-api.zh-CN.md)（[English](./docs/public-api.md)）。

## Scene JSON 与导出能力

建议将 CIF 解析与结构转换留在宿主或后端，向查看器传入可直接渲染的 `Scene JSON`：

```ts
type SceneJson = {
  name?: string;
  contents: Array<{
    type: string; // 'spheres' | 'cylinders' | 'lines' | 'arrows' | 'convex' | 'surface' | 'labels' | 'ellipsoids' | 'bezier'
    position?: [number, number, number];
    color?: string;
    visible?: boolean;
    selectable?: boolean;
    tooltip?: string;
    [key: string]: unknown;
  }>;
};
```

内置工具栏与宿主受控导出均支持 `PNG` 一键下载（内置旋转加载态与防连点）、按需加载的 `GLTF`/`GLB`/`USDZ` 导出、自定义 `fileOptions` 结构文件菜单以及 `onExportStatusChange` 导出状态回调。

## 性能优化与基准数据

核心已落地优化包括：全屏切换复用画布不重建 `Scene`、`ResizeObserver` 统一尺寸调度、缓存主 viewport 状态、dirty-driven 描边更新、按帧合并高频 hover 拾取、静态图元实例化合批与严格资源所有权销毁。完整架构与工程技术说明详见 [docs/matsci-crystal-viewer-kit-technical-specification.md](./docs/matsci-crystal-viewer-kit-technical-specification.md)。

<!-- BENCHMARK_RESULTS_START -->
### 最新 30 轮性能结果

测试环境以本次自动报告中的 `environment` 字段为准（Three.js r187，完成时间：2026-12-04T05:22:14.807Z）。表中格式为“30 轮中位数 / P95”。

#### 对比范围

旧版参考实现与当前组件库均使用统一 `crystal-viewer-benchmark-v2` 基准契约，可以比较大规模静态渲染、高频悬停输入和重复场景替换。

- 大规模静态场景：观察实例化批处理对构建阶段、主线程渲染提交和 draw calls 的影响。
- 高频交互：在同一组连续 240 次指针输入下，观察 hover 拾取是否按帧合并。
- 生命周期：在 30 轮 × 30 次重复场景替换后观察 geometry、texture 和末轮静默 Heap 快照，排查资源持续累积。
- 真实工作流扩展：实测含原子/化学键/多面体/晶胞/坐标轴小窗的真实晶体结构、`updateSettings` 增量更新以及 `setHighlights` 多点高亮切换。

#### 已验证的明显改善项（同协议 v2 对照）

下表仅保留旧版和新版在相同 v2 协议下都完成 30 轮、且中位数与 P95 均至少改善 20% 的指标。其余结果保留在原始报告 `benchmark-results/latest.md` 中，不作为正文优化结论。

| 场景 | 指标 | 旧版中位数 / P95 | 新版中位数 / P95 | 降幅 |
| --- | --- | ---: | ---: | --- |
| 1,000 原子静态 | 构建耗时 (ms) | 18.30 / 26.70 | 9.50 / 12.10 | 中位数 48.1%，P95 54.7% |
| 1,000 原子静态 | draw calls | 1000.00 / 1000.00 | 1.00 / 1.00 | 中位数 99.9%，P95 99.9% |
| 5,000 原子静态 | 构建耗时 (ms) | 36.00 / 47.60 | 11.10 / 15.40 | 中位数 69.2%，P95 67.6% |
| 5,000 原子静态 | draw calls | 5000.00 / 5000.00 | 1.00 / 1.00 | 中位数 100.0%，P95 100.0% |
| 10,000 原子静态 | 构建耗时 (ms) | 54.40 / 74.00 | 13.60 / 17.20 | 中位数 75.0%，P95 76.8% |
| 10,000 原子静态 | draw calls | 10000.00 / 10000.00 | 1.00 / 1.00 | 中位数 100.0%，P95 100.0% |
| 1,000 原子交互 | 构建耗时 (ms) | 27.20 / 65.70 | 10.60 / 14.40 | 中位数 61.0%，P95 78.1% |
| 1,000 原子交互 | hover raycast 次数 | 480.00 / 480.00 | 1.00 / 1.00 | 中位数 99.8%，P95 99.8% |
| 1,000 原子交互 | draw calls | 1000.00 / 1000.00 | 1.00 / 1.00 | 中位数 99.9%，P95 99.9% |
| 30 x 30 生命周期替换 | geometry 峰值 | 30.00 / 30.00 | 1.00 / 1.00 | 中位数 96.7%，P95 96.7% |
| 30 x 30 生命周期替换 | geometry 最终值 | 30.00 / 30.00 | 1.00 / 1.00 | 中位数 96.7%，P95 96.7% |

#### 主线程渲染提交与真实场景实测（Three.js r187）

除上述 v2 合成对照外，本次同时记录了不含 VSync 等待的同步 `renderScene()` CPU 提交耗时与真实多图层场景（30 轮中位数 / P95）：

| 场景 | 关键耗时（中位数 / P95） | 资源与稳定性 |
| --- | ---: | --- |
| 10,000 原子静态渲染提交 | 构建 13.60 / 17.20 ms；渲染 CPU 0.10 / 0.10 ms | draw calls 1.00，geometry 1.00 |
| 真实多图层晶体 Co24Cl8O48Te12（atoms/bonds/polyhedra/magmoms/unit_cell/axes + inset 轴） | 构建 12.00 / 13.70 ms；渲染 CPU 1.10 / 1.30 ms | draw calls 7.00，geometry 38.00；30 次替换后 geometry 38 / 38 |
| 增量设置更新 `updateSettings`（background + defaultZoom） | 1.20 / 1.60 ms | 触发重建 0 次；geometry 38 → 38 |
| 多点原子高亮 `setHighlights`（Hf3Mn3Ge3 4 位点开启/清除） | 开启 0.80 / 2.50 ms；清除 0.60 / 1.00 ms | geometry 基线/峰值/清除后 16 / 18 / 18 |

完整原始报告仍由基准脚本保存于 `benchmark-results/latest.json` 与 `benchmark-results/latest.md`，用于版本回归和审计；JS Heap 仅表示 JavaScript 堆，不代表系统内存或 GPU VRAM，因此不纳入正文的详细性能对比。

<!-- BENCHMARK_RESULTS_END -->

## 来源与致谢

`@zetamat-ai/matsci-crystal-viewer-kit`（与配套包 [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit)）在视觉风格与组件 API 约定上继承自 **Materials Project 团队** 开创的 [`materialsproject/mp-react-components`](https://github.com/materialsproject/mp-react-components)，并围绕 React 18/19、现代 Three.js、ESM 子路径、作用域 CSS、实例化渲染及自动化回归测试进行了深度工程升级。上游项目的版权声明与协议约束仍以上游仓库为准。

## 开发与发布

```bash
pnpm install
pnpm storybook             # 启动离线 Storybook（含真实结构 fixture，端口 6006）
pnpm check                 # TypeScript + Vitest + 构建 + AI 资产同步
pnpm fmt && pnpm lint      # Oxfmt & Oxlint 校验
pnpm benchmark:many-round  # 30 轮 Chromium 性能基准测试
```

发布通过 `pnpm release:prepare <patch|minor|major|version>` 准备版本并推送 `v<version>` tag，由 `.github/workflows/publish-npm.yml` 自动发包至 npm；私有镜像发布参考 `.env.publish.example`。

## 生态、贡献与协议

**ZetaMat-AI** 配套开源组件库：

- [`@zetamat-ai/matsci-plot-kit`](https://github.com/ZetaMat-AI/matsci-plot-kit) — 材料科学图表组件库（能带/DOS、声子、力学极坐标、光学光谱、2D/3D 相图）
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — 元素周期表与材料搜索栏组件库

欢迎 **Star**、提交 **Issue** 与 **Pull Request**，详见 [中文贡献指南](./CONTRIBUTING.zh-CN.md)（[English](./CONTRIBUTING.md)）及 [CHANGELOG.md](./CHANGELOG.md)。

本项目基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`）开源。部分组件设计与场景概念源自 [materialsproject/mp-react-components](https://github.com/materialsproject/mp-react-components)。
