<img src="https://raw.githubusercontent.com/ZetaMat-AI/matsci-crystal-viewer-kit/main/docs/assets/logo.svg" width="52" height="52" align="left" alt="@zetamat-ai/matsci-crystal-viewer-kit logo" />

# @zetamat-ai/matsci-crystal-viewer-kit

[简体中文](./README.zh-CN.md) · [English](./README.md)

[![npm](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-crystal-viewer-kit?style=flat-square)](https://www.npmjs.com/package/@zetamat-ai/matsci-crystal-viewer-kit)
[![Storybook](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?style=flat-square)](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/)
[![License](https://img.shields.io/badge/License-MITNC--1.0-dc2626?style=flat-square)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-16a34a?style=flat-square)](./CONTRIBUTING.zh-CN.md)

基于 **React + Three.js** 的现代化 3D 晶体结构、轨迹与声子振动查看器，采用标准化 `Scene JSON` 数据驱动架构、GPU 实例化合批以及 `PNG` / `GLTF` / `GLB` / `USDZ` 多格式导出。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-crystal-viewer-kit/ · **AI 索引**：[llms.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms.txt) · [scene-schema.json](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/scene-schema.json)

![交互式 3D 晶体结构可视化](./src/stories/assets/crystal-structure-viewer.png)

## 核心特性

- **实例化 `Scene JSON` 渲染内核**：支持原子、化学键、配位多面体、等值面、磁矩、单胞框与坐标轴小窗，将万级静态原子/化学键合并为单次 `THREE.InstancedMesh` 绘制调用。
- **静态、轨迹与声子动画统一架构**：`CrystalToolkitScene`、`CrystalToolkitAnimationScene` 与 `PhononAnimationScene` 共享同一套相机联动、拾取高亮与无损全屏生命周期。
- **可插拔面板与多格式导出**：内置可定制内联 SVG 工具栏、宿主设置/图例 `children` 插槽、作用域 CSS，以及 `PNG` / 按需加载 `GLTF` / `GLB` / `USDZ` 导出。

## 安装

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit three
```

Peer 依赖：`react >=18 <20`、`react-dom >=18 <20`、`three >=0.163.0 <0.190.0`。

## 快速上手

```tsx
import { CameraContextProvider, CrystalToolkitScene } from "@zetamat-ai/matsci-crystal-viewer-kit";
import "@zetamat-ai/matsci-crystal-viewer-kit/style.css";

export function StructureViewer({ sceneJson }: { sceneJson: unknown }) {
  return (
    <CameraContextProvider>
      <CrystalToolkitScene
        data={sceneJson}
        sceneSize={480}
        showControls
        showExpandButton
        showImageButton
        showExportButton
      />
    </CameraContextProvider>
  );
}
```

## 子路径导出

| 子路径                                                        | 导出内容                                                                                                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `@zetamat-ai/matsci-crystal-viewer-kit`                       | 全量根导出（`CrystalToolkitScene`、`CrystalToolkitAnimationScene`、`PhononAnimationScene`、`CameraContextProvider`、`Scene`） |
| `@zetamat-ai/matsci-crystal-viewer-kit/viewer` · `/animation` | 静态晶体查看器（`/viewer`）或轨迹与声子动画组件（`/animation`）                                                               |
| `@zetamat-ai/matsci-crystal-viewer-kit/scene`                 | 无框架耦合的 Three.js `Scene` 内核与导出工具                                                                                  |
| `@zetamat-ai/matsci-crystal-viewer-kit/style.css`             | 作用域组件样式表                                                                                                              |

详细 API 说明见 [docs/public-api.zh-CN.md](./docs/public-api.zh-CN.md)，技术架构见 [docs/matsci-crystal-viewer-kit-technical-specification.md](./docs/matsci-crystal-viewer-kit-technical-specification.md)。

<details>
<summary><b>30 轮 Chromium 性能基准测试摘要</b></summary>

<!-- BENCHMARK_RESULTS_START -->

### 最新 30 轮性能结果

测试环境：Three.js r187（30 轮中位数 / P95）：

| 场景                 | 指标               |    旧版中位数 / P95 | 新版中位数 / P95 | 降幅                      |
| -------------------- | ------------------ | ------------------: | ---------------: | ------------------------- |
| 1,000 原子静态       | 构建耗时 (ms)      |       18.30 / 26.70 |     9.50 / 12.10 | 中位数 48.1%，P95 54.7%   |
| 10,000 原子静态      | 构建耗时 (ms)      |       54.40 / 74.00 |    13.60 / 17.20 | 中位数 75.0%，P95 76.8%   |
| 10,000 原子静态      | draw calls         | 10000.00 / 10000.00 |      1.00 / 1.00 | 中位数 100.0%，P95 100.0% |
| 1,000 原子交互       | hover raycast 次数 |     480.00 / 480.00 |      1.00 / 1.00 | 中位数 99.8%，P95 99.8%   |
| 30 x 30 生命周期替换 | geometry 最终值    |       30.00 / 30.00 |      1.00 / 1.00 | 中位数 96.7%，P95 96.7%   |

完整原始报告见 [benchmark-results/latest.md](./benchmark-results/latest.md)。

<!-- BENCHMARK_RESULTS_END -->

</details>

## ZetaMat-AI MatSci 开源矩阵与协议

- [`@zetamat-ai/matsci-plot-kit`](https://github.com/ZetaMat-AI/matsci-plot-kit) — 能带/态密度、声子谱、力学极坐标、光学谱与多元相图
- [`@zetamat-ai/matsci-hypergraph-kit`](https://github.com/ZetaMat-AI/matsci-hypergraph-kit) — WebGL2 材料知识图谱与超图组件库
- [`@zetamat-ai/matsci-device-viewer-kit`](https://github.com/ZetaMat-AI/matsci-device-viewer-kit) — 3D 多层薄膜与光电器件叠层结构查看器
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — 交互式元素周期表与材料搜索栏

部分 `Scene JSON` 设计概念演进自 [`materialsproject/mp-react-components`](https://github.com/materialsproject/mp-react-components)。详见 [贡献指南](./CONTRIBUTING.zh-CN.md) 与 [CHANGELOG.md](./CHANGELOG.md)。基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 开源。
