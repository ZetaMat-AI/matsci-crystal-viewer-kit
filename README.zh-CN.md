# @zetamat-ai/matsci-crystal-viewer-kit

[中文](./README.zh-CN.md) | [English](./README.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-crystal-viewer-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-crystal-viewer-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-%E5%9C%A8%E7%BA%BF%E6%BC%94%E7%A4%BA-ff4785.svg)](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.zh-CN.md)

`@zetamat-ai/matsci-crystal-viewer-kit` 是一个面向材料科学展示场景的开源 React + Three.js 晶体结构可视化组件包，提供完整的晶体结构 3D viewer 运行时、工具栏、设置面板挂载位、图例挂载位、截图与模型导出能力。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-crystal-viewer-kit/
- **面向 AI Agent / 订阅**：[llms.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms-full.txt) · [scene-schema.json](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/scene-schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/rss.xml)

![交互式晶体结构展示](./src/stories/assets/crystal-structure-viewer.png)

## 概览

`matsci-crystal-viewer-kit` 是一个可复用的晶体结构查看器工具包，面向材料科学应用构建。它以 React 和 Three.js 为基础，提供适合生产环境的 3D viewer 外壳，覆盖场景渲染、交互、导出与宿主侧自定义扩展。

如果本项目对你有帮助，欢迎到 [GitHub](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) 点个 **Star**，也非常欢迎提交 **Issue** 和 **Pull Request**！

## 包发布状态

本包的开源版本已发布到 npm 公共仓库（`@zetamat-ai` 组织）：

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit
# 或
npm install @zetamat-ai/matsci-crystal-viewer-kit
```

它不是一个“页面级应用组件集合”，而是一个专注于晶体结构可视化的底层能力包。你可以把它理解为：

- 一个以 `Scene JSON` 为输入的数据驱动 3D 渲染运行时
- 一个可独立发布、可复用、可被宿主产品接入的晶体结构 viewer shell
- 一个已经完成过一轮生命周期、性能和展示优化收敛的工程化组件库

如果你只是想快速接入，直接看“快速开始”和“常用 Props”。  
如果你要维护或扩展，建议从“设计目标”“架构概览”“高性能设计”开始。

## 目录

1. [项目定位](#项目定位)
2. [来源与致谢](#来源与致谢)
3. [核心特性](#核心特性)
4. [为什么这个包值得单独存在](#为什么这个包值得单独存在)
5. [安装](#安装)
6. [对外导出](#对外导出)
7. [快速开始](#快速开始)
8. [常用 Props](#常用-props)
9. [Scene Runtime Settings](#scene-runtime-settings)
10. [Scene JSON 输入模型](#scene-json-输入模型)
11. [组件与架构概览](#组件与架构概览)
12. [核心运行链路](#核心运行链路)
13. [高性能设计与已实现优化](#高性能设计与已实现优化)
14. [交互与展示能力](#交互与展示能力)
15. [样式系统与宿主覆盖](#样式系统与宿主覆盖)
16. [导出能力](#导出能力)
17. [宿主集成建议](#宿主集成建议)
18. [开发命令](#开发命令)
19. [发布](#发布)
20. [创新点与性能基准](#创新点与性能基准)
21. [参与贡献](#参与贡献)
22. [开源协议](#开源协议)


## 项目定位

`matsci-crystal-viewer-kit` 从 `matsci-ui（mp-react-components）` 中抽离出来，目标非常明确：

- 接收宿主传入的 `Scene JSON`
- 在 React 中创建和维护一个可交互的 Three.js 场景
- 提供产品可用的 viewer 外壳，而不只是裸画布
- 允许宿主通过 props、children、文案和样式覆盖进行业务定制

它负责：

- 原子、键、晶胞、箭头、多面体、表面、标签等 3D 对象的统一渲染
- 旋转、缩放、点击选择、选中高亮、视角复位等 viewer 行为
- 工具栏、全屏、截图、导出、设置面板、图例挂载位
- 普通结构场景、通用动画场景、声子动画场景三类主路径

它不负责：

- 材料搜索页面本身
- 周期表与检索 UI
- 后端请求和数据缓存
- 将 CIF / 结构对象转成 Scene JSON 的上游业务逻辑

换句话说，这个包的职责是“晶体结构 viewer runtime + viewer shell”，而不是“完整材料平台前端”。

## 来源与致谢

`@zetamat-ai/matsci-crystal-viewer-kit`（以及同系列组件包 [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit)）均是从 `matsci-ui` 中单独抽取出来的独立组件包，而 `matsci-ui` 是在 Materials Project 团队维护的 [materialsproject/mp-react-components](https://github.com/materialsproject/mp-react-components) 基础上升级优化而来。

本组件包基本延续了 Materials Project（MP）的视觉风格与组件 API 设计，同时重点做了性能优化与现代化前端适配，包括：

- 面向现代 React（18/19）、Three.js、TypeScript、ESM 与独立 npm 包交付的工程化适配
- 去 Less 化的独立包级 CSS 样式体系、宿主可插拔设置/图例面板与导出能力扩展
- 渲染批处理、实例化、dirty-driven outline、resize 同步及场景生命周期的高频交互性能优化
- 渲染、资源释放、面板交互及全屏切换等场景的稳定性修复与自动化回归测试

衷心感谢 **Materials Project（MP）团队** 及 [`mp-react-components`](https://github.com/materialsproject/mp-react-components) 的所有贡献者在材料科学可视化领域的奠基性开源工作。上游项目的许可、版权声明和使用边界以其仓库中的最新说明为准。

本项目基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`）发布。

## 核心特性

当前版本已经具备一套完整、可交付的晶体结构查看器能力：

- 支持数据驱动渲染，输入是易于后端生成和传输的 `Scene JSON`
- 支持多种结构对象类型，包括 `spheres`、`cylinders`、`lines`、`arrows`、`convex`、`surface`、`labels`、`ellipsoids`、`bezier`
- 支持普通静态场景、滑杆动画场景、播放动画场景和声子振动动画场景
- 支持对象点击、单选/多选、outline 高亮、tooltip、inset 二级视图联动
- 支持截图导出、场景导出、宿主自定义导出菜单项
- 支持 settings panel 与 legend panel 作为宿主可插拔区域
- 支持本地 CSS 样式体系，不依赖 Less
- 支持在宿主中以 npm 包形式长期维护和升级

## 为什么这个包值得单独存在

这个包之所以值得被独立抽出来，不是因为“能画一个 3D 场景”，而是因为它已经具备了几个工程上很关键的特征：

- 生命周期完整：初始化、挂载、尺寸同步、销毁、全屏切换、动画切换都已收口
- 性能路径清晰：全屏不重建 Scene、ResizeObserver 统一尺寸同步、outline 改为 dirty-driven、viewport 配置不再每帧重复
- 模块边界清楚：交互、命中测试、选择、高亮、相机 framing、controls 已经拆成独立子模块
- 宿主友好：样式可覆盖、文案可覆盖、children 可挂载、导出链路可透传

这意味着它不再只是“某个页面里长出来的 3D 组件”，而是一个可以在多个宿主项目中复用的结构展示基础设施。

## 安装

直接从 npm 安装：

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit
```

当前 `peerDependencies`：

- `react >=18 <20`
- `react-dom >=18 <20`
- `three >=0.163.0 <0.190.0`

这意味着宿主项目需要自己提供 `react`、`react-dom` 和 `three`。  
这样做的好处是避免多份 `three` 运行时并存，减少实例不一致和 bundle 膨胀问题。

样式引入方式：

```ts
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';
```

## 对外导出

支持按需子路径导入以减小宿主包体：

- `@zetamat-ai/matsci-crystal-viewer-kit` — 全量根入口
- `@zetamat-ai/matsci-crystal-viewer-kit/viewer` — 仅静态晶体查看器（`CrystalToolkitScene`、`CameraContextProvider`、高亮与多语言类型）
- `@zetamat-ai/matsci-crystal-viewer-kit/animation` — 通用动画与声子振动查看器（`CrystalToolkitAnimationScene`、`PhononAnimationScene`）
- `@zetamat-ai/matsci-crystal-viewer-kit/scene` — 框架无关的底层 Three.js `Scene` 运行时与导出工具
- `@zetamat-ai/matsci-crystal-viewer-kit/style.css` — 作用域隔离样式入口
- `@zetamat-ai/matsci-crystal-viewer-kit/llms.txt` 与 `./scene-schema.json` — 随包发布的 AI Agent 指南与 Scene JSON Schema

根入口 [src/index.ts](./src/index.ts) 当前导出：

- `CameraContextProvider`
- `CrystalToolkitAnimationScene`
- `CrystalToolkitScene`
- `Download`
- `PhononAnimationScene`
- `Scene`

最常用的是：

- `CrystalToolkitScene`
- `CrystalToolkitAnimationScene`
- `PhononAnimationScene`
- `PrimitiveMode`、`SelectionMode` 类型

`Scene` 是底层运行时类，通常只在更底层定制时才会直接使用。

## 快速开始

```tsx
import {
  CameraContextProvider,
  CrystalToolkitScene,
} from '@zetamat-ai/matsci-crystal-viewer-kit';
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';

type ViewerProps = {
  sceneJson: any;
};

export function StructureViewer({ sceneJson }: ViewerProps) {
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
        }}
        toggleVisibility={{}}
        showControls
        showExpandButton
        showImageButton
        showExportButton
        showPositionButton
      />
    </CameraContextProvider>
  );
}
```

如果不需要多个 viewer 共享相机状态，也可以不包 `CameraContextProvider`，组件内部会退回到自己的 reducer。

## 常用 Props

以 [CrystalToolkitScene.tsx](./src/components/crystal-toolkit/CrystalToolkitScene/CrystalToolkitScene.tsx) 为例，最常用的 props 如下：

### 基础渲染

- `data`
  当前要渲染的 `Scene JSON`，这是最核心的输入。

- `settings`
  场景运行配置。常用项包括：
  - `renderer: 'webgl' | 'svg'`
  - `background`
  - `transparentBackground`
  - `antialias`
  - `staticScene`
  - `defaultZoom`
  - `zoomToFit2D`
  - `extractAxis`
  - `sphereSegments`
  - `cylinderSegments`
  - `sphereMode`
  - `cylinderMode`
  - `selectionMode`

- `sceneSize`
  viewer 画布尺寸，支持数字或字符串。

- `toggleVisibility`
  通过对象组名控制显隐，通常用于按元素组、晶胞、键、多面体等开关显示。

### 交互与视图

- `showControls`
  是否显示工具栏，默认一般开启。

- `showExpandButton`
  是否显示全屏按钮。

- `showImageButton`
  是否显示截图导出按钮。

- `showExportButton`
  是否显示模型导出按钮。

- `showPositionButton`
  是否显示“恢复初始视角”按钮。

- `animation`
  动画模式，常见值有：
  - `play`
  - `none`
  - `slider`

### 导出与事件

- `imageRequest`
  用于从外部触发截图或场景导出。

- `imageType`
  导出图片类型。

- `fileOptions`
  控制导出菜单项列表。

- `onObjectClicked`
  对象点击回调。

### 面板与文本

- `children`
  第一个 child 进入 settings panel，第二个 child 进入底部 legend panel。

- `texts`
  覆盖工具栏 tooltip 和导出菜单文案。

- `className`
  viewer 根节点 className。

## Scene Runtime Settings

三个 viewer 入口使用相同的渲染和交互配置。新增的性能与选择配置都是可选项，旧代码不传这些字段也可以继续运行。

```tsx
<CrystalToolkitScene
  data={sceneJson}
  settings={{
    sphereMode: 'instanced',
    cylinderMode: 'instanced',
    selectionMode: 'instance',
  }}
  onObjectClicked={(objects) => {
    // 回调仍然接收匹配的 Scene JSON 对象。
    console.log(objects);
  }}
/>
```

| 配置项 | 可选值 | 默认值 | 行为 |
| --- | --- | --- | --- |
| `sphereMode` | `'instanced' \| 'individual'` | `'instanced'` | 满足条件的静态重复球体使用一个 `THREE.InstancedMesh`，设为 `'individual'` 时每个球体使用独立 Three.js mesh。 |
| `cylinderMode` | `'instanced' \| 'individual'` | `'instanced'` | 满足条件的静态重复键段使用一个 `THREE.InstancedMesh`，设为 `'individual'` 时每个键段使用独立 mesh。 |
| `selectionMode` | `'object' \| 'instance'` | `'object'` | 按注册的场景对象整体选择，或通过 `instanceId` 只选择 `InstancedMesh` 中的一个实例。 |

### `sphereMode`

`'instanced'` 保留批量渲染路径，适合大规模静态结构。需要动画、标签、异构几何或其他不支持实例化的行为时，组件会安全回退到普通 mesh。需要每个原子都有独立 Three.js 节点的宿主可以使用 `'individual'`，但要承担相应的 draw call 成本。

### `cylinderMode`

`'instanced'` 会在键段共享兼容几何和材质属性时批量渲染静态键。存在逐键半径/颜色数组、交互元数据、动画或其他不兼容属性时会使用独立路径。宿主如果需要把每条键作为单独 Three.js 对象访问，可以使用 `'individual'`。

### `selectionMode`

`'object'` 是兼容旧版本的模式。点击后选择命中的注册 JSON 对象整体，保持 viewer 历史行为。`'instance'` 不拆分符合条件的图元批次，而是利用 Three.js 的 `intersection.instanceId` 区分 `InstancedMesh` 内的实例，因此只有被点击的图元会显示 outline。

回调协议不变：`onObjectClicked` 仍然返回 Scene JSON 对象数组，不会返回 Three.js 实例或内部选择引用。实例索引只用于内部命中测试和 outline；如果宿主需要稳定的原子索引，应把索引保存在输入 JSON 中，或为每个位点使用唯一对象组。

### 旧版本兼容性

- 既有 props 和 Scene JSON 格式继续有效。
- 不传 `selectionMode` 时默认使用 `'object'`，保持对象级选择。
- 不传 `sphereMode`、`cylinderMode` 时，符合条件的对象使用优化后的实例化路径；复杂或需要独立交互的对象继续回退到独立对象。
- `Scene`、`CrystalToolkitAnimationScene` 和 `PhononAnimationScene` 使用相同的配置名称。
- 对外回调仍返回原始 JSON 对象，不暴露 Three.js 实例或内部选择引用。

完整的配置矩阵和迁移示例见 [docs/public-api.zh-CN.md](./docs/public-api.zh-CN.md)。

## Scene JSON 输入模型

这个包的设计核心是：Three.js 场景不是由宿主手写 mesh，而是由宿主或后端传入 `Scene JSON`。

这套设计的价值有三点：

- 后端或 Python 端更容易生成
- 数据和渲染职责解耦
- 更容易做跨项目接入与协议演进

从代码看，类型收敛在 [scene-types.ts](./src/components/crystal-toolkit/scene/scene-types.ts)。

典型对象类型包括：

- `spheres`
  原子球，最常见的节点类型

- `cylinders`
  键、连接杆

- `lines`
  晶胞线框

- `arrows`
  坐标轴、向量

- `convex`
  配位多面体

- `surface`
  表面对象

- `ellipsoids`
  椭球

- `bezier`
  曲线

- `labels`
  标签与文本

建议把 Scene JSON 视为一层稳定协议，而不是在宿主里直接混写 Three.js 对象创建逻辑。

## 组件与架构概览

核心目录位于：

[src/components/crystal-toolkit](./src/components/crystal-toolkit)

可以按职责分成五层。

### 1. React 组件层

主要文件：

- [CrystalToolkitScene.tsx](./src/components/crystal-toolkit/CrystalToolkitScene/CrystalToolkitScene.tsx)
- [CrystalToolkitAnimationScene.tsx](./src/components/crystal-toolkit/CrystalToolkitAnimationScene/CrystalToolkitAnimationScene.tsx)
- [PhononAnimationScene.tsx](./src/components/crystal-toolkit/PhononAnimationScene/PhononAnimationScene.tsx)
- [SceneToolbar.tsx](./src/components/crystal-toolkit/SceneToolbar.tsx)

职责：

- viewer 布局壳层
- mount node 管理
- 工具栏按钮和面板挂载
- React props 到 Scene runtime 的桥接

### 2. 共享 glue 层

主要文件：

- [sceneComponentShared.ts](./src/components/crystal-toolkit/sceneComponentShared.ts)
- [sceneComponentUtils.ts](./src/components/crystal-toolkit/sceneComponentUtils.ts)
- [sceneExport.ts](./src/components/crystal-toolkit/sceneExport.ts)

职责：

- `Scene` 实例创建与销毁
- shared effects 收口
- camera 状态同步
- 导出行为触发

### 3. Scene runtime 层

核心文件：

- [Scene.ts](./src/components/crystal-toolkit/scene/Scene.ts)

职责：

- renderer、camera、scene、labelRenderer 生命周期管理
- controls、outline、tooltip、inset 协同
- add / render / resize / destroy 主路径
- 交互、命中测试、选择、高亮、动画编排

### 4. Scene 子模块层

主要文件：

- [scene-controls.ts](./src/components/crystal-toolkit/scene/scene-controls.ts)
- [scene-camera.ts](./src/components/crystal-toolkit/scene/scene-camera.ts)
- [scene-graph.ts](./src/components/crystal-toolkit/scene/scene-graph.ts)
- [scene-hit-test.ts](./src/components/crystal-toolkit/scene/scene-hit-test.ts)
- [scene-interaction.ts](./src/components/crystal-toolkit/scene/scene-interaction.ts)
- [scene-object-registry.ts](./src/components/crystal-toolkit/scene/scene-object-registry.ts)
- [selection-controller.ts](./src/components/crystal-toolkit/scene/selection-controller.ts)
- [tooltip-helper.ts](./src/components/crystal-toolkit/scene/tooltip-helper.ts)
- [inset-helper.ts](./src/components/crystal-toolkit/scene/inset-helper.ts)

职责：

- 降低 `Scene.ts` 的体量与耦合度
- 让命中测试、选择、高亮、相机 framing、控制器等能力可独立维护

### 5. Three 对象构造与动画层

主要文件：

- [three_builder.ts](./src/components/crystal-toolkit/scene/three_builder.ts)
- [animation-helper.ts](./src/components/crystal-toolkit/scene/animation-helper.ts)
- [phonon-animation-helper.ts](./src/components/crystal-toolkit/scene/phonon-animation-helper.ts)
- [RadiusTubeBufferGeometry.ts](./src/components/crystal-toolkit/scene/RadiusTubeBufferGeometry.ts)

职责：

- 将 Scene JSON 转成具体的 Three.js 对象
- 构建 geometry、material、mesh
- 为普通动画和声子动画提供支持

## 核心运行链路

```mermaid
flowchart TD
  A["宿主传入 data / settings / props"] --> B["CrystalToolkitScene / AnimationScene"]
  B --> C["createSceneLifecycle()"]
  C --> D["new Scene(...)"]
  D --> E["Scene.configureScene()"]
  E --> F["buildSceneGraph()"]
  F --> G["ThreeBuilder.makeObject()"]
  G --> H["Three.js Scene / Camera / Renderer"]
  H --> I["Scene.renderScene()"]
  B --> J["useSceneSharedEffects()"]
  J --> K["addToScene / toggleVisibility / resize / export / animation"]
```

更具体一点：

1. React 组件创建 mount node。
2. `createSceneLifecycle()` 实例化底层 `Scene`。
3. `Scene` 初始化 renderer、camera、lights、tooltip、controls、outline、inset。
4. `data` 变化时，`useSceneSharedEffects()` 触发 `scene.addToScene(...)`。
5. `addToScene()` 内部通过 `buildSceneGraph()` 和 `ThreeBuilder` 构造对象。
6. 可点击对象、tooltip 对象和 outline 对象都会注册到 object registry 中。
7. `renderScene()` 输出主场景、标签层、outline 和 inset。

## 高性能设计与已实现优化

这一节只写已经进入主路径的优化，不把规划项写成既成事实。

### 1. 全屏切换不再销毁并重建 Scene

早期常见问题是全屏切换引发 Scene、renderer、controls、订阅和事件监听全部重建，进而造成闪烁、状态丢失和额外初始化开销。

当前实现已经改成：

- 保留底层 `Scene` 实例
- 容器变化后通过 `attachToMountNode()` 重新绑定 DOM
- 调用 `resizeRendererToDisplaySize()`
- 调用 `renderScene()` 做稳定重绘

这使全屏切换从“重建运行时”变成“重绑与重绘”，明显降低了抖动和闪烁。

### 2. Resize 行为统一收敛到 `ResizeObserver`

在 React 组件层，`useResizeObserver` 监听 mount node 尺寸变化，并统一转发给：

- `scene.current.resizeRendererToDisplaySize()`

而 `Scene.resizeRendererToDisplaySize()` 内部负责：

- renderer 尺寸同步
- label renderer 尺寸同步
- viewport / scissor 重设
- 必要时触发重绘

这样可以避免多个 resize 入口互相打架，减少“容器变了但 3D 没跟着变”的问题。

### 3. 主 viewport 状态不再每帧重复设置

`Scene.ts` 中已经引入：

- `mainViewportConfigured`
- `syncMainViewport()`

主 viewport 的 `setSize`、`setViewport`、`setScissor` 不再放在每帧渲染路径里，而是收敛到：

- 初始化阶段
- `attachToMountNode()`
- `resizeRendererToDisplaySize()`
- inset 渲染后的主 viewport 恢复

这降低了 WebGL 每帧固定开销，尤其有利于后续多 viewport 或 multi-pass 继续演化。

### 4. Outline 高亮改为 dirty-driven 更新

`Scene.ts` 当前使用：

- `outlineDirty`
- `refreshOutlineIfNeeded()`

只有在下列情况下才真正刷新 outline：

- selection 改变
- 场景数据替换
- `toggleVisibility()` 导致选中对象不可见
- 需要恢复旧 selection

这让 outline 从“帧驱动”变成“状态驱动”，静态场景下可以减少大量无意义的重建。

### 批量几何与精确拾取

满足条件的静态球体和键段共享几何体、材质和 `InstancedMesh`。raycast 结果保留 `instanceId`，因此实例级点击和 outline 不需要把每个原子或键拆成独立 Three.js 节点。动画、逐实例样式和其他不兼容对象继续使用独立对象回退路径。

### 5. `toggleVisibility` 与 selection 清理联动

对象隐藏后，如果 selection 还残留，会造成：

- outline 残留
- inset 与主场景状态不一致
- 逻辑状态和可视状态脱节

当前 `toggleVisibility()` 已经联动：

- `selectionController.removeInvisibleSelections(...)`
- `outlineDirty = true`
- `renderScene()`

这样显隐切换后，选择态和显示态始终一致。

### 6. Scene 运行时职责已经做过一轮模块化拆分

这不是“微观帧优化”，但它是后续持续优化能成立的前提。

当前已经把以下能力从 `Scene.ts` 中拆出：

- 命中测试
- 交互桥接
- 对象注册
- selection 与 outline
- controls
- camera framing
- tooltip
- inset

收益是：

- 降低单文件复杂度
- 更容易定位性能热点
- 更容易替换某一块实现而不伤到全局

### 7. 类型与示例数据解耦

`SceneJsonObject` 等类型已经收敛到：

- [scene-types.ts](./src/components/crystal-toolkit/scene/scene-types.ts)

示例数据迁移到：

- [fixtures](./src/components/crystal-toolkit/fixtures)

这样运行时代码不再依赖大 fixture 文件，打包边界更干净，也为后续 tree shaking 和 bundle 分析提供了更清晰的结构。

## 创新点与性能基准

本节只记录已经进入当前主路径的实现和本次最新自动基准结果。性能数据来自当前机器、当前浏览器和固定测试参数，不应直接外推为所有设备的固定性能承诺。

### 创新点

1. **交互实例化渲染**：统一球体对象中的原子优先使用 `InstancedMesh`；raycast 通过 `instanceId` 映射到原子数据，因此批量渲染不会牺牲点击和 tooltip 的单原子精度。
2. **实例级悬浮高亮**：通过 `instanceColor` 只修改当前命中的原子，移出时恢复该实例颜色，不会造成整组原子同时变色，也不需要为每个原子复制材质。
3. **单帧单次 hover 拾取**：连续 `mousemove` 事件通过 `requestAnimationFrame` 合并，同一帧只保留最新坐标并执行一次 raycast，同时复用结果处理 tooltip、cursor 和重绘。
4. **共享资源与生命周期分离**：区分场景对象资源和 builder 共享缓存，场景替换释放非共享资源，viewer 销毁时统一释放缓存，避免重复替换导致几何体计数持续增长。
5. **高频路径低分配**：复用 raycast 的屏幕向量、指针向量和高亮颜色对象，减少鼠标移动过程中的临时 Three.js 对象和 GC 压力。
6. **更新边界控制**：对象可见性通过索引增量更新，resize 和指针事件通过 rAF 收敛，React 回调使用稳定引用，减少无关 props 变化造成的完整场景重建。

### 参考实现与当前实现对照总表

参考对象为 `matsci-ui` 中的 MP 衍生晶体预览实现。下表只说明本组件库实际新增或收敛的工程能力；没有把参考组件已经具备的晶体结构表达、Three.js 基础渲染和交互能力重复包装成创新。

| 能力维度 | 参考实现的基础形态 | 本组件库的实现与收益 | 展示/行为兼容性 |
| --- | --- | --- | --- |
| 组件边界 | 预览能力与业务页面组织在一起 | 抽取为独立 React 组件、场景管理器和配置入口，可被材料库、详情页、对话和工作流复用 | 保留原有 scene JSON 展示模型 |
| 场景更新 | 数据、回调和展示设置容易共同进入更新路径 | 拆分场景拓扑、对象索引、可见性、回调和展示参数；只有影响拓扑或几何的变化才重建 | 结构内容、主题、相机和控制项不变 |
| 大规模原子 | 批量原子可能按普通 Mesh 展开 | 同形状静态球体批量使用一个 `InstancedMesh`，复用 geometry/material | 位置、半径、颜色、光照和结构布局不变 |
| 逐原子交互 | 批处理后容易丢失原子级命中上下文 | 通过 `intersection.instanceId` 建立实例索引到 JSON 对象的映射 | 点击、tooltip、cursor 和单原子选择保持可用 |
| hover 高亮 | 可能修改整批对象或复制材质 | 使用 `instanceColor` 只更新当前实例，并保存/恢复实例基础颜色 | 不再出现整组原子被变色，视觉语义更精确 |
| 高频指针 | burst `mousemove` 可能重复 raycast 和状态处理 | 使用 rAF 保留最新指针位置，同一帧最多一次 hover raycast | 不改变最终指针位置和命中结果 |
| 高频临时对象 | 命中测试过程可能反复创建向量 | 复用 `Vector2` 等 scratch 对象，降低分配和 GC 压力 | 命中坐标、tooltip 位置和相交判断不变 |
| 几何/材质资源 | 场景替换和共享缓存的所有权边界不够清晰 | 场景资源、共享 builder 缓存和 viewer 销毁分别管理；替换释放非共享资源，最终销毁释放缓存 | 保留结构切换、动画和导出能力 |
| 生命周期验证 | 仅靠页面观感难以发现资源累积 | 增加 30 轮 × 30 次替换的自动观测，并记录 geometry、texture 和三段 JS Heap | 不影响运行时展示 |
| resize | 多入口 resize 可能在同一帧重复执行 | ResizeObserver、窗口变化和容器变化统一到 rAF，同一帧最多一次真实 resize | 保留自适应尺寸、比例和 viewport |
| 高 DPI | 设备 DPR 可能直接放大画布成本 | 提供 `maxPixelRatio`，由应用按场景配置 DPR 上限 | 通过配置在清晰度和 GPU 压力间取平衡 |
| 标签与 DOM | 大量 CSS2D 标签会增加布局和内存压力 | `maxLabelCount` 控制标签预算，默认限制显式标签数量 | 标签功能保留，密集结构按预算展示 |
| 全屏/放大 | 全屏切换可能重建 Scene | 保留 Scene，改为重绑挂载节点、同步尺寸并重绘 | 视角和结构状态不因放大切换丢失 |
| 轮廓高亮 | 可能每帧刷新 outline | 使用 dirty-driven 更新，只在 selection/可见性/场景变化时刷新 | 选中轮廓视觉效果保留 |
| React 集成 | 三维异常容易影响外围页面 | 应用侧使用 lazy、Suspense、局部 ErrorBoundary 和查询缓存 | 三维失败时其他业务区域可继续工作 |
| 性能证据 | 缺少统一可导出的重复测试协议 | Storybook 提供 30 轮自动基准、JSON/Markdown 导出和固定采样参数 | 不改变业务 API |

#### 渲染、资源与图形管线增量

| 能力维度 | 旧实现的处理方式 | 新实现的处理方式 | 直接优势 | 量化/验证状态 |
| --- | --- | --- | --- | --- |
| 球体几何缓存 | `getSphereGeometry()` 每次生成新几何体，场景内重复参数不能跨对象复用 | 按半径、球面起止角和分段数建立缓存键，缓存 geometry 并标记共享所有权 | 降低重复几何构建和 GPU geometry 数量 | 结构性优化已确认；统一协议原始报告可审计 |
| 圆柱/箭头/立方体缓存 | 圆柱、箭头头部和立方体几何体缺少集中缓存 | 分别使用 cylinder/head/cube cache，按真实几何参数复用 | 键、箭头和立方体密集场景减少构建分配 | 源码已确认；旧版量化待补测 |
| 材质缓存 | `makeMaterial()` 每次直接创建材质 | 按 renderer、材质类型、参数、颜色和透明度建立缓存；需要独立变体时 clone | 共享材质与变体材质边界清晰，减少材质对象数量 | 源码已确认；旧版量化待补测 |
| 静态原子批处理 | 每个位置创建一个普通 Mesh | 满足静态、同形状且无 hoverLabel 条件时使用 InstancedMesh；复杂对象安全回退 | 大规模原子由逐对象提交变为实例批次 | 结构性优化已确认；统一协议原始报告可审计 |
| 实例颜色 | 普通 Mesh 直接改材质，批处理后没有单实例颜色路径 | 使用 `instanceColor` 保存基础颜色并更新单个 instance | 保留单原子颜色和 hover 语义，避免整批变色/材质复制 | 交互功能回归已覆盖；FPS/内存百分比待 A/B |
| 键/线定位计算 | 每个位置对重复向量、方向和四元数的创建分散在构建路径 | 统一 `getSegmentPlacement()` 返回 midpoint、direction、quaternion、length、end | 减少重复几何定位逻辑，更新和初次构建共用同一规则 | 源码已确认；旧版量化待补测 |
| 虚线 | 创建 LineDashedMaterial 后没有统一的样式解析边界 | 统一颜色、宽度、scale、dashSize、gapSize，并在需要时调用 `computeLineDistances()` | 虚线视觉正确，更新时不必走完整场景重建 | 展示回归已覆盖；耗时待补测 |
| 透明表面 | 透明属性散落在 surface/convex 构建路径 | 统一设置 `transparent` 和 `depthWrite=false` | 降低透明面深度遮挡造成的错误重绘，保持表面叠加效果 | 展示回归已覆盖；GPU 指标待补测 |
| 参数更新 | 半径、边缘或线材质更新可能直接替换而不统一处理旧资源 | 统一 geometry replacement 和 material dispose，跳过共享资源释放 | 防止参数拖动造成旧几何/材质残留 | 场景替换资源计数稳定；旧版同协议待补测 |
| DPR | 直接使用设备 DPR，4K/高密度屏幕会线性放大 framebuffer | `maxPixelRatio` 默认上限 2，宿主可配置 | 控制 GPU 像素填充成本，同时保留清晰度调节 | 当前基准 DPR=1；不同 DPR 对照待补测 |
| CSS2D 标签 | 标签数量完全由输入决定 | `maxLabelCount` 默认 250，0 可关闭 | 限制 DOM、布局和文本节点内存预算 | 配置/功能已确认；标签密集 A/B 待补测 |

#### 更新、交互与生命周期增量

| 能力维度 | 旧实现的处理方式 | 新实现的处理方式 | 直接优势 | 量化/验证状态 |
| --- | --- | --- | --- | --- |
| hover 事件 | `mousemove` 直接执行 raycast、tooltip 和重绘 | 最新坐标写入 ref，rAF 每帧最多一次拾取 | 事件 burst 不再按事件数放大 CPU 工作 | 调度语义已确认；统一协议原始报告可审计 |
| 命中临时对象 | Scene 命中路径内分散创建屏幕/指针向量 | `scene-hit-test` 复用 Vector2 scratch 对象 | 降低高频分配和 GC 抖动 | 源码已确认；分配量待 profiler A/B |
| 交互候选集合 | clickable 和 tooltip 路径分别命中，容易重复拾取 | registry 同时维护 clickable、tooltip 和去重后的 interactive 集合 | 一次 raycast 结果同时服务 tooltip、cursor 和交互判断 | 调度语义已确认；统一协议原始报告可审计 |
| 对象查找 | 可见性操作依赖完整场景树查找 | `objectNameIndex` Map 建立名称到 Object3D 的索引 | 显示开关从遍历转为索引访问 | 功能回归已确认；切换耗时待补测 |
| selection 与 visibility | 隐藏对象可能保留 selection/outline | 隐藏后调用 `removeInvisibleSelections()` 并标记 outline dirty | selection、outline、inset 与可见状态一致 | 功能回归已确认 |
| outline | 选择后刷新路径较频繁 | `outlineDirty` 只在 selection、场景替换和可见性变化时刷新 | 静态场景减少后处理构造和重复绘制 | 当前静态基准帧间隔见报告；旧版待补测 |
| resize | window resize 和容器 resize 都可能立即执行真实 resize | ResizeObserver/window/挂载变化统一进 rAF，pending frame 可取消 | 连续尺寸变化每帧最多一次真实 resize | 代码路径已确认；次数 A/B 待补测 |
| viewport/scissor | inset 绘制后的 WebGL 状态恢复边界分散 | 主 viewport/scissor 有缓存状态，inset 后显式恢复 | 避免辅助视图影响主视图后续绘制 | 多视图功能回归已确认 |
| 全屏/放大 | 放大路径容易重新初始化 viewer | `attachToMountNode()` 只重挂载 canvas/CSS2D，保留 Scene、renderer、controls | 减少重建、闪烁、状态丢失和资源瞬时峰值 | 功能回归已确认；重建次数 A/B 待补测 |
| 相机同步 | controls 的每次 change 更容易立即触发 React dispatch | ref 保存瞬时值，50ms 窗口合并不可见的中间状态 | 降低 React 全局状态更新和父树重渲染 | 交互回归已确认；dispatch 次数 A/B 待补测 |
| 生命周期销毁 | 逻辑集中，pending 事件/动画/DOM/renderer 释放边界较粗 | 统一取消 rAF/timer、移除监听、销毁 controls/inset/debug、释放场景和 renderer | 降低路由切换、反复打开和场景替换的残留风险 | 生命周期路径已确认；统一协议原始报告可审计 |
| 共享资源所有权 | 场景资源与可复用资源可能混用 | `markSharedThreeResource`/`isSharedThreeResource` 区分所有权 | 避免共享资源被提前 dispose，也避免最终销毁漏释放 | 源码已确认；正式 heap snapshot 待补测 |

#### 架构、展示与交付增量

| 能力维度 | 旧实现的处理方式 | 新实现的处理方式 | 直接优势 | 量化/验证状态 |
| --- | --- | --- | --- | --- |
| Scene 结构 | Scene.ts 和多个 React scene 组件各自包含大量生命周期、交互和导出逻辑 | 拆分 camera、controls、graph、registry、hit-test、interaction、selection、tooltip、export | 单一热点可独立优化，减少重复逻辑和回归面 | 源码/模块边界已确认；不直接等同于运行时加速 |
| React 生命周期 | 静态、动画、声子组件重复维护初始化、resize、camera sync | `createSceneLifecycle()`、`useSceneSharedEffects()`、`useSceneCameraSync()` 共享路径 | 统一销毁和更新语义，减少三份实现漂移 | 三类组件 typecheck/test 已通过 |
| 回调稳定性 | props callback 变化可能影响 effect 依赖和重建 | `onObjectClickedRef` 持有最新回调，不作为初始化 effect 的重建条件 | 业务回调更新不重建 WebGL runtime | 源码已确认 |
| 动画回退 | 所有对象难以同时满足实例化和逐对象动画 | 静态可批处理，animate/hoverLabel/异构对象走普通 Mesh | 在保留动画、标签和复杂语义的前提下使用优化路径 | 动画功能回归已确认 |
| 导出 | PNG/GLTF/GLB/USDZ 逻辑分散在各 React 组件 | `sceneExport` 统一文件命名、导出分发和宿主 setProps | 导出行为一致，底层 runtime 与 UI 解耦 | 导出回归已覆盖 |
| 场景/fixture 边界 | 示例 scene 数据与运行时代码边界较近 | scene types、demo fixtures 和运行时模块分离 | 更清晰的 tree-shaking、打包和维护边界 | 构建产物已验证 |
| 包交付 | 应用源码和组件能力混合消费 | `exports` 明确入口、style.css、peerDependencies 和独立 dist | 避免重复 React/Three，便于版本化消费和升级 | npm 0.1.6 发布并被宿主安装 |
| 性能证据 | 主要靠人工观感和单次测量 | Storybook 多场景 30 轮、CLI 自动落 JSON/Markdown 并同步文档 | 每次优化可重复、可审计、可回归 | 当前报告 30 轮完成 |

其中“源码/功能差异已确认”说明新实现确实存在对应代码路径；“百分比待 A/B”表示尚未在相同机器和协议下运行旧实现，不能据此写成性能提升比例。当前新实现的实际数据见下方自动报告。

### 已实现优化方案

| 优化方向 | 当前实现 | 不改变的展示/交互能力 |
| --- | --- | --- |
| 重复原子渲染 | 同形状球体使用 `InstancedMesh` 和共享 geometry/material | 原子位置、半径、颜色和光照效果 |
| 交互批处理 | `intersection.instanceId` 映射原子索引 | 点击、tooltip、cursor 和单原子高亮 |
| 材质内存 | 实例颜色替代逐原子材质克隆 | 元素颜色和悬浮反馈 |
| 高频输入 | rAF 合帧、单帧单次 raycast | 指针响应和命中精度 |
| 命中测试 | 复用 `Vector2`，减少临时对象 | 命中坐标和 tooltip 定位 |
| 场景替换 | 递归释放非共享 geometry/material/texture | 结构切换和相机行为 |
| 画布 resize | ResizeObserver + rAF 合并 | 尺寸自适应和视口比例 |
| 高分辨率 | `maxPixelRatio` 限制 | 视觉清晰度与可配置 DPR |
| 复杂对象兼容 | 动画、hoverLabel、异构语义回退普通 Mesh | 原有复杂场景行为 |
| 图元资源复用 | sphere/cylinder/head/cube geometry cache 与 material cache | 降低重复构建和 GPU 资源数量 |
| 复杂图元正确性 | 虚线距离、透明深度写入、surface normals、convex edge 独立处理 | 保留复杂结构的视觉正确性 |
| 更新资源安全 | geometry/material 替换前按共享标记释放旧资源 | 降低半径、线型和多面体更新造成的残留 |
| 对象索引 | object name Map + clickable/tooltip/interactive registry | 可见性切换和拾取减少全场景遍历 |
| 辅助视图状态 | 主 viewport/scissor 缓存并在 inset 后恢复 | 轴视图不污染主视图渲染状态 |
| 相机和回调 | camera change 50ms 合并、最新回调 ref | 降低父级 React 更新，不丢最终视角 |
| 全屏 runtime | attachToMountNode 重挂载而非重建 | 保留视角和资源，减少放大闪烁 |
| 结构化导出 | sceneExport 统一 PNG/GLTF/GLB/USDZ 和命名 | 保持导出能力，减少组件重复代码 |

### 多轮性能基准测试

基准入口是 Storybook 的 `Many Round Protocol`。运行一次会自动执行：

- 1,000、5,000、10,000 原子静态场景（含不含 VSync 等待的主线程 `renderScene()` CPU 提交耗时）；
- 1,000 原子 clickable + tooltip 交互场景与 240 次连续 `mousemove` hover 压测；
- 30 轮 × 30 次同名场景替换的生命周期测试；
- 真实多图层晶体结构（`Co24Cl8O48Te12`，含 atoms / bonds / polyhedra / unit_cell / axes + inset 轴小窗）、`updateSettings` 增量更新与 `setHighlights` 多点高亮切换测试；
- 构建耗时、渲染 CPU 提交耗时、帧间隔中位数/P95/P99、draw calls、geometry、texture、三角形和 JS Heap 快照。

统一对照协议固定为同一 Chromium、1280 x 720 视口、DPR 1、800 x 600 隐藏画布、白底 WebGL、20 球体分段、无标签/无 inset、相同 scene JSON。静态与交互测试均为 30 轮，每轮含 5 帧预热、8 个双帧间隔样本和 240 次连续指针输入；生命周期测试为 30 轮、每轮 30 次场景替换。每轮销毁后即时记录 JS Heap，并在每个场景末轮销毁后静默观察 3 秒与 6 秒（不注入人工压力缓冲污染跨轮堆基线）；所有结果自动计算平均值、中位数、P95、P99、标准差、最小值和最大值。命令行执行 `pnpm benchmark:many-round` 会自动写入 `benchmark-results/latest.json`、`benchmark-results/latest.md`，并同步更新中英文 README、技术说明及 `llms.txt`。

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

## 交互与展示能力

### 工具栏能力

当前工具栏主路径支持：

- 全屏
- 截图与 3D 模型导出（导出中自动展示旋转加载图标并防连点）
- 结构文件导出（通过 `fileOptions` 由宿主按需挂载）
- 视角复位
- 设置面板开合

工具栏默认使用**零依赖内置内联 SVG 图标**（无需额外安装任何图标库），同时支持通过 `texts` 自定义全部文案，以及通过 `icons?: Partial<CrystalToolkitSceneIcons>` 按槽位（`enterFullScreen` / `exitFullScreen` / `settings` / `resetCamera` / `captureImage` / `exportingImage` / `exportFile`）替换为任意自定义 `ReactNode` 图标。

核心实现位于：

- [SceneToolbar.tsx](./src/components/crystal-toolkit/SceneToolbar.tsx)
- [SceneIcons.tsx](./src/components/icons/SceneIcons.tsx)

### 选择与高亮

点击对象后，viewer 会：

- 命中测试识别对象
- 将对象与其 JSON 引用映射起来
- 更新 selection controller
- 重建或跳过 outline
- 必要时更新 inset 二级视图

默认 `selectionMode: 'object'` 保持历史上的整组选择。使用 `selectionMode: 'instance'` 时，批量 `InstancedMesh` 内只有实际命中的一个原子或键会显示 outline，`onObjectClicked` 的 JSON 回调结构不变。

这套链路比“直接点 mesh 改材质”更稳定，也更适合后续扩展。

### 动画能力

除了静态结构场景外，当前还提供：

- `CrystalToolkitAnimationScene`
- `PhononAnimationScene`

支持：

- `play`
- `none`
- `slider`

以及声子相关的 amplitude、phase、eigenvector、velocity 驱动。

### 导出能力

当前 viewer 能力包括：

- PNG 截图导出（宿主未传 `setProps` 时自动触发浏览器直接下载；已传 `setProps` 的宿主可通过 `autoDownloadPng` 显式开启直接下载）
- 懒加载 GLTF / GLB / USDZ 3D 模型导出（异步导出期间工具栏自动展示加载动画）
- 通过 `onExportStatusChange` 回调监听导出生命周期（`start` / `success` / `error`），便于对接宿主 Toast 或进度提示
- 通过 `fileOptions` + `showExportButton` 挂载宿主侧自定义结构文件导出菜单（如 CIF / POSCAR / JSON）

## 样式系统与宿主覆盖

样式入口：

```ts
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';
```

这个包的样式是 package-local 的，目标不是替换宿主全局样式，而是为 viewer 提供一套稳定可覆盖的局部视觉系统。

常用覆盖锚点：

- `.mcv-theme`
- `.mcv-root`
- `data-slot="viewer-shell"`
- `data-slot="scene-frame"`
- `data-slot="settings-panel"`
- `data-slot="legend-panel"`
- `data-slot="toolbar"`
- `data-slot="menu"`
- `data-slot="tooltip"`
- `data-slot="scrubber"`

宿主覆盖示例：

```css
.mcv-theme {
  --mcv-color-primary: #073179;
  --mcv-border-radius: 8px;
}

.mcv-root [data-slot='settings-panel'] {
  max-width: 360px;
}
```

如果宿主要做产品化包装，建议优先通过 token 和 `data-slot` 做覆盖，而不是直接深层覆写随机 class。

## 导出能力

这个包的导出链路分两层：

### 1. viewer 内部导出能力

由 `sceneExport.ts` 和 `download-event.ts` 驱动，负责：

- 接收导出请求
- 调用 `Scene` 生成目标数据
- 回传到 props 或宿主回调

### 2. 宿主业务导出能力

宿主可以把模型导出、截图导出、JSON 导出继续桥接到自己的业务链路中，例如：

- 上传到服务端
- 走宿主下载菜单
- 与详情页业务导出统一

## 宿主集成建议

### 1. 把 Scene JSON 生成留在宿主或后端

这个包最适合做“viewer runtime”，不适合在包内继续承载业务建模逻辑。  
如果宿主已经有后端 scene builder，优先直接把 Scene JSON 传进来。

### 2. viewer 不是首屏刚需时，建议宿主侧 lazy load

这个包依赖 Three.js，天然不是最轻的组件。  
如果页面首屏不一定马上展示结构，可以在宿主侧对 viewer 做 lazy load。

### 3. 保证 `react` / `react-dom` / `three` 去重

因为这些都是 peer dependencies，宿主在 Vite / Webpack / pnpm workspace 中应尽量保证单实例，避免出现多份 `three` 带来的运行时问题。

### 4. 高密度业务配置放在宿主层

例如：

- bonding mode
- radii mode
- color scheme
- draw repeats
- polyhedra 开关

这些都更适合宿主层决定，再转换成 `settings`、`toggleVisibility` 或 Scene JSON 视觉变换输入。

## 开发命令

常用命令：

- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm storybook`
- `pnpm build-storybook`
- `pnpm release:pack`

当前 scripts 位于 [package.json](./package.json)：

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm storybook
pnpm build-storybook
pnpm release:pack
```

其中：

- `build` 会清理 `dist`、执行 rollup 构建并准备样式产物
- `storybook` 会启动组件独立演示面，适合做截图和回归验证
- `build-storybook` 会产出静态演示站点
- `prepack` 已配置，所以 `npm pack` / `npm publish` 时会自动构建

### Storybook 与真实结构 Demo

仓库内已经提供了最小 Storybook 演示面，包含两类 story：

- 包内 `simple-scene` fixture，用于基础渲染回归
- 真实结构本地 fixture，用于直接提交静态 Scene JSON

默认会导出这些结构 ID：

- `463206`
- `294068`
- `304763`
- `8233`
- `379864`
- `372653`

这些结构当前在 Storybook 中的本地文件位置：

- [src/demo/fixtures](./src/demo/fixtures)

这些 `json` 已经由本地 `material-search` 数据离线生成。Storybook 不会在运行时请求接口，也不会依赖 token、代理或 `structure-service`。

如果后续要替换演示数据，直接覆盖同名 `json` 文件即可。

## 发布

常见发布命令：

```bash
pnpm release:prepare patch
pnpm release:prepare 0.3.3 --notes "Describe the release"
pnpm release:publish:npm
pnpm release:publish:mirror
pnpm release minor --notes-file ./release-notes.md
```

- **开源版发布到 npm（`@zetamat-ai/matsci-crystal-viewer-kit`）**：推荐通过 GitHub Actions（`.github/workflows/publish-npm.yml`）自动发布——推送与 `package.json` 版本一致的 tag（如 `v0.3.3`）或在 Actions 页面手动触发。
- **发布到自定义/私有镜像源**：复制 `.env.publish.example` 为 `.env.publish.local`（已被 `.gitignore` 忽略），配置 `MIRROR_REGISTRY`、`MIRROR_SCOPE`、`MIRROR_NPMRC` 后执行 `pnpm release:publish:mirror`。

发布脚本会处理：

- 版本号更新与 `CHANGELOG.md` 追加
- 发布前检查（`typecheck` / `test` / `build`）
- 临时目录打包发布，避免修改或污染仓库内的 `package.json` 与本地 `.npmrc`

默认开源 registry 配置见 [package.json](./package.json)。

## 参与贡献

非常欢迎 **Star**、**Issue** 和 **Pull Request**！

如果这个组件包对你的研究或产品有帮助，欢迎在 [GitHub 仓库](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) 点个 Star 支持我们。

欢迎在以下方向直接参与贡献：

- bug 修复与回归测试补充
- 文档改进与使用示例补充
- 可访问性与交互细节优化
- 渲染与交互性能优化
- 国际化与多语言支持

提交代码前请先阅读 [中文贡献指南](./CONTRIBUTING.zh-CN.md)（[Contributing Guide](./CONTRIBUTING.md)），了解本地开发、检查命令与 PR 规范。如果你计划引入较大的行为或 API 变更，建议先提交 [Issue](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit/issues) 沟通目标与兼容性影响。

## 开源协议

本项目基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)（`LicenseRef-MITNC-1.0`）发布。
部分组件设计与场景模型思想源自 [materialsproject/mp-react-components](https://github.com/materialsproject/mp-react-components)，请同时遵守上游仓库的许可证与声明。
