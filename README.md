<img src="https://raw.githubusercontent.com/ZetaMat-AI/matsci-crystal-viewer-kit/main/docs/assets/logo.svg" width="52" height="52" align="left" alt="@zetamat-ai/matsci-crystal-viewer-kit logo" />

# @zetamat-ai/matsci-crystal-viewer-kit

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-crystal-viewer-kit?style=flat-square)](https://www.npmjs.com/package/@zetamat-ai/matsci-crystal-viewer-kit)
[![Storybook](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?style=flat-square)](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/)
[![License](https://img.shields.io/badge/License-MITNC--1.0-dc2626?style=flat-square)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-16a34a?style=flat-square)](./CONTRIBUTING.md)

Modern **React + Three.js** 3D crystal structure, trajectory, and phonon animation viewer driven by a renderer-ready `Scene JSON` contract with instanced GPU batching and `PNG` / `GLTF` / `GLB` / `USDZ` export.

- **Live Storybook Demo**: https://zetamat-ai.github.io/matsci-crystal-viewer-kit/ · **AI Agents**: [llms.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms.txt) · [scene-schema.json](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/scene-schema.json)

![Interactive crystal structure visualization](./src/stories/assets/crystal-structure-viewer.png)

## Highlights

- **Instanced `Scene JSON` Runtime**: Renders atoms, bonds, polyhedra, surfaces, magmoms, unit cells, and inset axes — batching 10,000+ static atoms/bonds into a single `THREE.InstancedMesh` draw call.
- **Static, Trajectory & Phonon Modes**: `CrystalToolkitScene`, `CrystalToolkitAnimationScene`, and `PhononAnimationScene` share one camera, picking, and fullscreen-reattachment lifecycle.
- **Pluggable Shell & Export**: Overridable inline SVG toolbar, host settings/legend `children` slots, scoped CSS, and one-click `PNG` / lazy-loaded `GLTF` / `GLB` / `USDZ` export.

## Installation

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit three
```

Peer dependencies: `react >=18 <20`, `react-dom >=18 <20`, `three >=0.163.0 <0.190.0`.

## Quick Start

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

## Subpath Exports

| Subpath                                                       | Contents                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `@zetamat-ai/matsci-crystal-viewer-kit`                       | Full root re-export (`CrystalToolkitScene`, `CrystalToolkitAnimationScene`, `PhononAnimationScene`, `CameraContextProvider`, `Scene`) |
| `@zetamat-ai/matsci-crystal-viewer-kit/viewer` · `/animation` | Static crystal viewer (`/viewer`) or trajectory & phonon viewers (`/animation`)                                                       |
| `@zetamat-ai/matsci-crystal-viewer-kit/scene`                 | Framework-agnostic Three.js `Scene` runtime & export helpers                                                                          |
| `@zetamat-ai/matsci-crystal-viewer-kit/style.css`             | Scoped package stylesheet                                                                                                             |

Full API reference: [docs/public-api.md](./docs/public-api.md) · Architecture & benchmarks: [docs/matsci-crystal-viewer-kit-technical-specification.md](./docs/matsci-crystal-viewer-kit-technical-specification.md).

<details>
<summary><b>Verified 30-Round Chromium Performance Benchmarks</b></summary>

<!-- BENCHMARK_RESULTS_START -->

#### Verified A/B Improvements (`crystal-viewer-benchmark-v2`, 30 rounds each)

Measured in headless Chromium (1280×720 viewport, 800×600 canvas, DPR 1, Three.js r187, completed 2026-12-04T05:22:14.807Z). Format: `median / P95`:

| Scenario                   | Metric                     |    Legacy Reference |   Current Kit | Improvement                 |
| -------------------------- | -------------------------- | ------------------: | ------------: | --------------------------- |
| 1,000 static atoms         | Build time (ms)            |       18.30 / 26.70 |  9.50 / 12.10 | Median -48.1%, P95 -54.7%   |
| 1,000 static atoms         | Draw calls                 |   1000.00 / 1000.00 |   1.00 / 1.00 | Median -99.9%, P95 -99.9%   |
| 10,000 static atoms        | Build time (ms)            |       54.40 / 74.00 | 13.60 / 17.20 | Median -75.0%, P95 -76.8%   |
| 10,000 static atoms        | Draw calls                 | 10000.00 / 10000.00 |   1.00 / 1.00 | Median -100.0%, P95 -100.0% |
| 1,000 interactive atoms    | Hover raycasts (240 moves) |     480.00 / 480.00 |   1.00 / 1.00 | Median -99.8%, P95 -99.8%   |
| 30 x 30 scene replacements | Final geometries           |       30.00 / 30.00 |   1.00 / 1.00 | Median -96.7%, P95 -96.7%   |

Full raw reports: [benchmark-results/latest.md](./benchmark-results/latest.md).

<!-- BENCHMARK_RESULTS_END -->

</details>

## ZetaMat-AI MatSci Ecosystem & License

- [`@zetamat-ai/matsci-plot-kit`](https://github.com/ZetaMat-AI/matsci-plot-kit) — Band/DOS, phonon, polar mechanical, optical & 2D/3D phase diagrams
- [`@zetamat-ai/matsci-hypergraph-kit`](https://github.com/ZetaMat-AI/matsci-hypergraph-kit) — WebGL2 materials knowledge hypergraph viewer
- [`@zetamat-ai/matsci-device-viewer-kit`](https://github.com/ZetaMat-AI/matsci-device-viewer-kit) — 3D layered thin-film & optoelectronic device stack viewer
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — Interactive periodic table & materials search bar

Portions of the `Scene JSON` conventions build upon [`materialsproject/mp-react-components`](https://github.com/materialsproject/mp-react-components). See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CHANGELOG.md](./CHANGELOG.md). Licensed under [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE).
