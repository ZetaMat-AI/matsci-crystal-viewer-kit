# @zetamat-ai/matsci-crystal-viewer-kit

[English](./README.md) | [中文](./README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-crystal-viewer-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-crystal-viewer-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785.svg)](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

Modern **React + Three.js** 3D crystal structure and phonon animation viewer for materials science applications. Provides a data-driven `Scene JSON` rendering runtime, instanced geometry batching, customizable toolbar and settings/legend slots, and PNG/3D model export.

- **Interactive Storybook Demo**: https://zetamat-ai.github.io/matsci-crystal-viewer-kit/
- **For AI Agents**: [llms.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms-full.txt) · [scene-schema.json](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/scene-schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/rss.xml)

![Interactive crystal structure visualization](./src/stories/assets/crystal-structure-viewer.png)

## Features

- **Data-Driven `Scene JSON` Primitives**: Renders `spheres`, `cylinders`, `lines`, `arrows`, `convex` polyhedra, `surface`, `labels`, `ellipsoids`, and `bezier` curves without tying the runtime to CIF parsing or backend APIs.
- **Static, Trajectory & Phonon Animation**: Includes `CrystalToolkitScene`, `CrystalToolkitAnimationScene` (slider/playback), and `PhononAnimationScene` sharing one lifecycle and camera architecture.
- **Instanced Batching & Precise Picking**: Batches eligible static atoms and bonds into `THREE.InstancedMesh` (cutting 10k-atom draw calls from `10,000 → 1`) while supporting single/multi selection, dirty-driven outlines, tooltips, and inset orientation axes.
- **Pluggable Shell, Slots & Export**: Zero-dependency inline SVG toolbar (`icons` & `texts` overridable), host-provided settings/legend panel slots via `children`, fullscreen canvas reattachment (no WebGL teardown), and `PNG` / lazy-loaded `GLTF` / `GLB` / `USDZ` + host `fileOptions` export.
- **Scoped CSS & Clean Subpaths**: Package-scoped CSS with zero Less requirement and lean subpath entry points (`/viewer`, `/animation`, `/scene`).

## Installation

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit three
```

Peer dependencies: `react >=18 <20`, `react-dom >=18 <20`, `three >=0.163.0 <0.190.0`.

Import the package stylesheet once in your app entry:

```ts
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';
```

## Quick Start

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

`CameraContextProvider` is optional — omit it to use the viewer's internal camera state.

## Subpath Exports & Key Props

| Subpath | Contents |
| --- | --- |
| `@zetamat-ai/matsci-crystal-viewer-kit` | Full root re-export (`CrystalToolkitScene`, `CrystalToolkitAnimationScene`, `PhononAnimationScene`, `CameraContextProvider`, `Scene`, `Download`) |
| `@zetamat-ai/matsci-crystal-viewer-kit/viewer` | Static crystal viewer only (`CrystalToolkitScene`, `CameraContextProvider`, highlights & text types) |
| `@zetamat-ai/matsci-crystal-viewer-kit/animation` | Animated trajectory & phonon viewers (`CrystalToolkitAnimationScene`, `PhononAnimationScene`) |
| `@zetamat-ai/matsci-crystal-viewer-kit/scene` | Framework-agnostic Three.js `Scene` engine & export helpers |
| `@zetamat-ai/matsci-crystal-viewer-kit/style.css` | Scoped package stylesheet |
| `@zetamat-ai/matsci-crystal-viewer-kit/llms.txt` & `./scene-schema.json` | Bundled LLM guide and Scene JSON Schema |

Key component props:

- **Rendering**: `data` (`Scene JSON`), `settings`, `sceneSize`, `toggleVisibility`, `highlights`
- **Toolbar & View**: `showControls`, `showExpandButton`, `showImageButton`, `showExportButton`, `showPositionButton`, `animation` (`'play' | 'none' | 'slider'`)
- **Export & Events**: `imageRequest`, `imageType`, `fileOptions`, `autoDownloadPng`, `exportFilePrefix`, `exportFileNames`, `onExportStatusChange`, `onObjectClicked`
- **Customization**: `children` (1st child → settings panel, 2nd child → legend panel), `texts`, `icons` (`Partial<CrystalToolkitSceneIcons>`), `className`

## Instanced Rendering & Selection Settings

| Setting | Values | Default | Behavior |
| --- | --- | --- | --- |
| `sphereMode` | `'instanced' \| 'individual'` | `'instanced'` | Batches eligible static spheres into one `THREE.InstancedMesh` (auto-falls back when needed). |
| `cylinderMode` | `'instanced' \| 'individual'` | `'instanced'` | Batches eligible static bond segments into one `THREE.InstancedMesh`. |
| `selectionMode` | `'object' \| 'instance'` | `'object'` | Highlights either the whole JSON object group (`'object'`) or the hit `instanceId` (`'instance'`). |

`onObjectClicked` always returns the original `Scene JSON` objects for full backward compatibility. See [docs/public-api.md](./docs/public-api.md) ([中文](./docs/public-api.zh-CN.md)) for the full settings matrix, type exports, and migration examples.

## Scene JSON & Export

Keep CIF conversion and upstream structure parsing outside the viewer and pass a rendering-ready `Scene JSON`:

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

Toolbar and host-triggered exports support direct `PNG` download (with built-in spinner & duplicate-click guard), lazy-loaded `GLTF`/`GLB`/`USDZ` model export, custom `fileOptions` menu entries, and `onExportStatusChange` lifecycle hooks.

## Performance & Benchmarks

Key maintained optimizations include fullscreen canvas reattachment without WebGL teardown, `ResizeObserver`-coalesced sizing, cached viewport state, dirty-driven outline updates, RAF-coalesced hover raycasting, instanced static primitives, and strict resource ownership/disposal. For full architecture and module design, see [docs/matsci-crystal-viewer-kit-technical-specification.md](./docs/matsci-crystal-viewer-kit-technical-specification.md).

<!-- BENCHMARK_RESULTS_START -->
#### Verified A/B Improvements (`crystal-viewer-benchmark-v2`, 30 rounds each)

Measured in headless Chromium (1280×720 viewport, 800×600 canvas, DPR 1, Three.js r187, completed 2026-12-04T05:22:14.807Z). Only metrics where both median and P95 improved by at least 20% under the identical v2 contract are listed below (format: `median / P95`):

| Scenario | Metric | Legacy Reference | Current Kit | Improvement |
| --- | --- | ---: | ---: | --- |
| 1,000 static atoms | Build time (ms) | 18.30 / 26.70 | 9.50 / 12.10 | Median -48.1%, P95 -54.7% |
| 1,000 static atoms | Draw calls | 1000.00 / 1000.00 | 1.00 / 1.00 | Median -99.9%, P95 -99.9% |
| 5,000 static atoms | Build time (ms) | 36.00 / 47.60 | 11.10 / 15.40 | Median -69.2%, P95 -67.6% |
| 5,000 static atoms | Draw calls | 5000.00 / 5000.00 | 1.00 / 1.00 | Median -100.0%, P95 -100.0% |
| 10,000 static atoms | Build time (ms) | 54.40 / 74.00 | 13.60 / 17.20 | Median -75.0%, P95 -76.8% |
| 10,000 static atoms | Draw calls | 10000.00 / 10000.00 | 1.00 / 1.00 | Median -100.0%, P95 -100.0% |
| 1,000 interactive atoms | Build time (ms) | 27.20 / 65.70 | 10.60 / 14.40 | Median -61.0%, P95 -78.1% |
| 1,000 interactive atoms | Hover raycasts (240 moves) | 480.00 / 480.00 | 1.00 / 1.00 | Median -99.8%, P95 -99.8% |
| 1,000 interactive atoms | Draw calls | 1000.00 / 1000.00 | 1.00 / 1.00 | Median -99.9%, P95 -99.9% |
| 30 x 30 scene replacements | Peak geometries | 30.00 / 30.00 | 1.00 / 1.00 | Median -96.7%, P95 -96.7% |
| 30 x 30 scene replacements | Final geometries | 30.00 / 30.00 | 1.00 / 1.00 | Median -96.7%, P95 -96.7% |

#### Main-Thread Render CPU & Real-World Workflows (30 rounds, `median / P95`)

In addition to the synthetic v2 contract, the suite measures VSync-free synchronous `renderScene()` CPU submission time and representative production workflows:

| Scenario | Key Timing (`median / P95`) | Resources & Stability |
| --- | ---: | --- |
| 10,000 static atoms (instanced) | Build 13.60 / 17.20 ms; render CPU 0.10 / 0.10 ms | 1.00 draw call, 1.00 geometry |
| Multi-layer crystal `Co24Cl8O48Te12` (atoms/bonds/polyhedra/magmoms/unit_cell/axes, inset axes) | Build 12.00 / 13.70 ms; render CPU 1.10 / 1.30 ms | 7.00 draw calls, 38.00 geometries; 30× replace peak/final 38/38 |
| Incremental `updateSettings` (background + zoom) | 1.20 / 1.60 ms | 0 scene rebuilds; geometries 38 → 38 |
| Multi-point `setHighlights` (`Hf3Mn3Ge3`, 4 sites on/off) | Apply 0.80 / 2.50 ms; clear 0.60 / 1.00 ms | Geometries base/peak/cleared 16 / 18 / 18 |

Full raw JSON and Markdown reports are stored in [benchmark-results/latest.json](./benchmark-results/latest.json) and [benchmark-results/latest.md](./benchmark-results/latest.md).

<!-- BENCHMARK_RESULTS_END -->

## Origin & Acknowledgements

`@zetamat-ai/matsci-crystal-viewer-kit` (along with [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit)) builds upon the visual conventions and component API concepts pioneered by the **Materials Project team** in [`materialsproject/mp-react-components`](https://github.com/materialsproject/mp-react-components), modernized for React 18/19, modern Three.js, ESM subpaths, scoped CSS, instanced rendering, and automated regression testing. Upstream copyright notices and license terms remain governed by the upstream repository.

## Development & Release

```bash
pnpm install
pnpm storybook             # Offline Storybook with real structure fixtures (port 6006)
pnpm check                 # TypeScript + Vitest + build + AI asset sync
pnpm fmt && pnpm lint      # Oxfmt & Oxlint
pnpm benchmark:many-round  # 30-round Chromium benchmark suite
```

Releases are prepared via `pnpm release:prepare <patch|minor|major|version>` and published automatically to npm via `.github/workflows/publish-npm.yml` on `v<version>` tag push (private mirror publishing is configurable via `.env.publish.example`).

## Ecosystem, Contributing & License

Companion open-source packages under **ZetaMat-AI**:

- [`@zetamat-ai/matsci-plot-kit`](https://github.com/ZetaMat-AI/matsci-plot-kit) — Scientific charts (band/DOS, phonon, mechanical polar, optical, 2D/3D phase diagrams)
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — Periodic table & materials search controls

Stars, Issues, and PRs are always welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) ([中文](./CONTRIBUTING.zh-CN.md)) and [CHANGELOG.md](./CHANGELOG.md).

Licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) (`LicenseRef-MITNC-1.0`). Portions of the component design and scene concepts are derived from [materialsproject/mp-react-components](https://github.com/materialsproject/mp-react-components).
