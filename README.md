# @zetamat-ai/matsci-crystal-viewer-kit

[English](./README.md) | [中文](./README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-crystal-viewer-kit.svg)](https://www.npmjs.com/package/@zetamat-ai/matsci-crystal-viewer-kit)
[![Live Demo](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785.svg)](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

`@zetamat-ai/matsci-crystal-viewer-kit` is an open-source React and Three.js toolkit for interactive crystal structure visualization. It provides a complete 3D viewer runtime, a toolbar, extensible settings and legend panel slots, image capture, and scene export for materials science applications.

- **Interactive Storybook Demo**: https://zetamat-ai.github.io/matsci-crystal-viewer-kit/
- **For AI Agents**: [llms.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms.txt) · [llms-full.txt](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/llms-full.txt) · [scene-schema.json](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/scene-schema.json) · [rss.xml](https://zetamat-ai.github.io/matsci-crystal-viewer-kit/rss.xml)

![Interactive crystal structure visualization](./src/stories/assets/crystal-structure-viewer.png)

## Overview

`matsci-crystal-viewer-kit` is a reusable crystal structure viewer toolkit designed for production materials-science applications. It provides a data-driven 3D viewer shell built with React and Three.js, including rendering, interaction, export, lifecycle management, and host-side customization hooks.

If you find this project helpful, please consider giving it a **Star** on [GitHub](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — **Issues** and **Pull Requests** are always welcome!

## Package Availability

The open-source package is published to the public npm registry under the `@zetamat-ai` scope:

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit
# or
npm install @zetamat-ai/matsci-crystal-viewer-kit
```

It is a focused visualization capability package, not a page-level application component collection. It can be understood as:

- a data-driven 3D rendering runtime that accepts `Scene JSON`
- a publishable and reusable crystal structure viewer shell
- an engineering-oriented component library with lifecycle, performance, and visual presentation maintenance

For integration, start with [Quick Start](#quick-start) and [Common Props](#common-props). For maintenance or extension work, review [Architecture](#architecture), [Runtime Flow](#runtime-flow), and [Performance Design](#performance-design-and-maintained-optimizations).

## Contents

1. [Project Scope](#project-scope)
2. [Origin and Acknowledgements](#origin-and-acknowledgements)
3. [Core Features](#core-features)
4. [Why This Package Exists](#why-this-package-exists)
5. [Installation](#installation)
6. [Public Exports](#public-exports)
7. [Quick Start](#quick-start)
8. [Common Props](#common-props)
9. [Scene Runtime Settings](#scene-runtime-settings)
10. [Scene JSON Input Model](#scene-json-input-model)
11. [Architecture](#architecture)
12. [Runtime Flow](#runtime-flow)
13. [Performance Design and Maintained Optimizations](#performance-design-and-maintained-optimizations)
14. [Interaction and Presentation](#interaction-and-presentation)
15. [Styling and Host Overrides](#styling-and-host-overrides)
16. [Export Capabilities](#export-capabilities)
17. [Host Integration Guidance](#host-integration-guidance)
18. [Development Commands](#development-commands)
19. [Release](#release)
20. [Contributing](#contributing)
21. [License](#license)

## Project Scope

`matsci-crystal-viewer-kit` is split from the crystal visualization capability of `matsci-ui (mp-react-components)`. Its responsibilities are intentionally focused:

- receive host-provided `Scene JSON`
- create and maintain an interactive Three.js scene in React
- provide a product-ready viewer shell rather than a bare canvas
- let hosts customize behavior through props, children, text overrides, and CSS overrides

The package is responsible for:

- rendering atoms, bonds, unit cells, arrows, polyhedra, surfaces, labels, and other 3D objects
- rotation, zoom, picking, selection highlighting, and camera reset behavior
- toolbar controls, fullscreen, image capture, scene export, settings panels, and legend panel slots
- static structure scenes, generic animation scenes, and phonon animation scenes

The package is not responsible for:

- material search pages or periodic-table UI
- backend requests, data caching, or authentication
- converting CIF files or upstream structure objects into `Scene JSON`
- domain-specific workflow orchestration in the host application

In short, the package provides a crystal viewer runtime and viewer shell, not a full materials platform frontend.

## Origin and Acknowledgements

`@zetamat-ai/matsci-crystal-viewer-kit` (along with its companion package [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit)) was extracted independently from `matsci-ui`. `matsci-ui` itself was upgraded and optimized from [materialsproject/mp-react-components](https://github.com/materialsproject/mp-react-components), maintained by the Materials Project team.

This package largely preserves the visual style and component API conventions of Materials Project while introducing targeted performance optimizations and modern frontend adaptations, including:

- engineering modernization for React 18/19, modern Three.js, TypeScript, ESM, and standalone npm delivery
- decoupled, package-scoped CSS styling (no Less build requirement), pluggable settings/legend slots, and host export hooks
- rendering, instancing, dirty-driven outline, resize, and lifecycle performance optimizations for high-frequency viewer operations
- stability fixes and automated regression tests covering rendering, resource disposal, panel interactions, and fullscreen transitions

We extend our sincere gratitude to the **Materials Project team** and all contributors to [`mp-react-components`](https://github.com/materialsproject/mp-react-components) for their pioneering open-source work in materials science visualization. Upstream copyright notices, license terms, and usage boundaries remain governed by the upstream repository.

## Core Features

- Data-driven rendering with host- or backend-generated `Scene JSON`
- Support for `spheres`, `cylinders`, `lines`, `arrows`, `convex`, `surface`, `labels`, `ellipsoids`, and `bezier` objects
- Static scenes, slider-driven animation scenes, playback animation scenes, and phonon animation scenes
- Object picking, single and multiple selection, outline highlighting, tooltips, and inset-view coordination
- Image capture, scene export, and host-defined export menu items
- Pluggable settings and legend panels through `children`
- Package-local CSS, without a Less build requirement
- Long-term npm package delivery for host applications

## Why This Package Exists

The package is separated not merely because it can render a 3D scene, but because it has clear engineering boundaries:

- **Complete lifecycle:** initialization, mounting, resize synchronization, disposal, fullscreen transitions, and animation switching are managed as explicit paths.
- **Focused performance paths:** fullscreen does not reconstruct the `Scene`; resize work is centralized; outline work is dirty-driven; avoidable per-frame viewport configuration is removed.
- **Modular runtime:** interaction, hit testing, selection, highlighting, camera framing, and controls are separated into focused modules.
- **Host-friendly extension:** styling, text, children slots, and export flow are designed to be overridden or extended without forking the viewer runtime.

This makes the package a reusable foundation for crystal-structure visualization rather than a 3D component coupled to one page.

## Installation

Install from npm:

```bash
pnpm add @zetamat-ai/matsci-crystal-viewer-kit
```

Peer dependencies:

- `react >=18 <20`
- `react-dom >=18 <20`
- `three >=0.163.0 <0.190.0`

The host owns these dependencies so that one React and Three.js runtime is shared, avoiding incompatible instances and unnecessary bundle duplication.

Import the package stylesheet:

```ts
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';
```

## Public Exports

Subpath entry points for lean host bundles:

- `@zetamat-ai/matsci-crystal-viewer-kit` — full root export
- `@zetamat-ai/matsci-crystal-viewer-kit/viewer` — static crystal viewer only (`CrystalToolkitScene`, `CameraContextProvider`, highlights & text types)
- `@zetamat-ai/matsci-crystal-viewer-kit/animation` — animated trajectory & phonon viewers (`CrystalToolkitAnimationScene`, `PhononAnimationScene`)
- `@zetamat-ai/matsci-crystal-viewer-kit/scene` — framework-agnostic Three.js `Scene` engine & export helpers
- `@zetamat-ai/matsci-crystal-viewer-kit/style.css` — scoped package stylesheet
- `@zetamat-ai/matsci-crystal-viewer-kit/llms.txt` & `./scene-schema.json` — bundled LLM guide and Scene JSON Schema

The root entry point, [src/index.ts](./src/index.ts), exports:

- `CameraContextProvider`
- `CrystalToolkitAnimationScene`
- `CrystalToolkitScene`
- `Download`
- `PhononAnimationScene`
- `Scene`
- `PrimitiveMode` and `SelectionMode` types

Most host applications use `CrystalToolkitScene`, `CrystalToolkitAnimationScene`, or `PhononAnimationScene`. `Scene` is the lower-level runtime class for advanced customization.

## Quick Start

```tsx
import {
  CameraContextProvider,
  CrystalToolkitScene,
} from '@zetamat-ai/matsci-crystal-viewer-kit';
import '@zetamat-ai/matsci-crystal-viewer-kit/style.css';

type ViewerProps = {
  sceneJson: unknown;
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

`CameraContextProvider` is optional. Without it, the component falls back to its internal reducer for camera state.

## Common Props

### Rendering

- `data`: the `Scene JSON` structure to render
- `settings`: scene runtime configuration, including `renderer`, `background`, `transparentBackground`, `antialias`, `staticScene`, `defaultZoom`, `zoomToFit2D`, `extractAxis`, `sphereSegments`, `cylinderSegments`, `sphereMode`, `cylinderMode`, and `selectionMode`
- `sceneSize`: canvas size, as a number or CSS size string
- `toggleVisibility`: controls object-group visibility, such as atoms, bonds, unit cells, or polyhedra

### Interaction and View

- `showControls`: shows the viewer toolbar
- `showExpandButton`: shows fullscreen control
- `showImageButton`: shows image capture control
- `showExportButton`: shows scene export control
- `showPositionButton`: shows reset-camera control
- `animation`: selects `play`, `none`, or `slider` animation behavior

### Export and Events

- `imageRequest`: host trigger for image or scene export
- `imageType`: requested image export type
- `fileOptions`: export menu entries
- `onObjectClicked`: object selection callback

### Panels and Text

- `children`: the first child is mounted in the settings panel; the second child is mounted in the legend panel
- `texts`: overrides toolbar tooltips and export menu labels
- `className`: adds a viewer root class for host styling

## Scene Runtime Settings

The three viewer entry points accept the same rendering and interaction settings. The new performance and selection settings are optional, so an existing call that omits them remains valid.

```tsx
<CrystalToolkitScene
  data={sceneJson}
  settings={{
    sphereMode: 'instanced',
    cylinderMode: 'instanced',
    selectionMode: 'instance',
  }}
  onObjectClicked={(objects) => {
    // The callback still receives the matching Scene JSON objects.
    console.log(objects);
  }}
/>
```

| Setting | Values | Default | Behavior |
| --- | --- | --- | --- |
| `sphereMode` | `'instanced' \| 'individual'` | `'instanced'` | Uses one `THREE.InstancedMesh` for eligible repeated static spheres, or one Three.js mesh per sphere when set to `'individual'`. |
| `cylinderMode` | `'instanced' \| 'individual'` | `'instanced'` | Uses one `THREE.InstancedMesh` for eligible repeated static bond segments, or one mesh per segment when set to `'individual'`. |
| `selectionMode` | `'object' \| 'instance'` | `'object'` | Selects the registered scene object as a whole, or selects one entry in an `InstancedMesh` by its `instanceId`. |

### `sphereMode`

`'instanced'` preserves the batched rendering path and is the recommended value for large static structures. Objects that need animation, labels, heterogeneous geometry, or another unsupported per-object behavior safely fall back to regular meshes. `'individual'` is intended for integrations that need one Three.js node per atom and accepts the corresponding draw-call cost.

### `cylinderMode`

`'instanced'` batches static bond segments when they share compatible geometry and material properties. Bonds with per-segment radius or color arrays, interaction metadata, animation, or other incompatible attributes use the individual path. Set `'individual'` when host code needs to address each bond segment as its own Three.js object.

### `selectionMode`

`'object'` is the compatibility mode. A click selects the registered JSON object represented by the hit scene node, which matches the historical behavior of the viewer. `'instance'` keeps eligible primitives batched but uses Three.js `intersection.instanceId` to distinguish entries inside an `InstancedMesh`; only the hit primitive is outlined.

The callback contract does not change: `onObjectClicked` continues to receive an array of Scene JSON objects. The instance index is used internally for hit testing and outline rendering, so hosts that need a stable atom index should keep that index in the input JSON object or use a unique object group per site.

### Backward compatibility

- Existing props and Scene JSON formats remain valid.
- Omitting `selectionMode` keeps object-level selection through the `'object'` default.
- Omitting `sphereMode` and `cylinderMode` uses the optimized instanced path when the object is eligible; complex or interactive objects retain their individual fallback.
- `Scene`, `CrystalToolkitAnimationScene`, and `PhononAnimationScene` share the same setting names.
- The public callback still returns the original JSON objects rather than Three.js instances or internal selection references.

See the concise reference in [docs/public-api.md](./docs/public-api.md) for the complete setting matrix and migration examples.

## Scene JSON Input Model

The viewer consumes a JSON-friendly scene graph. The scene payload is intended to be generated by a host application or backend service and passed to the viewer without tying the runtime to CIF parsing or a particular materials database.

```ts
type SceneJson = {
  name?: string;
  contents: SceneObject[];
};

type SceneObject = {
  type: string;
  position?: [number, number, number];
  color?: string;
  visible?: boolean;
  selectable?: boolean;
  tooltip?: string;
  [key: string]: unknown;
};
```

The concrete schema is defined by the runtime builders. Keep expensive parsing, format conversion, and request caching outside the viewer package.

## Architecture

### 1. React Component Layer

- `CrystalToolkitScene`: static crystal scene entry
- `CrystalToolkitAnimationScene`: generic animation scene entry
- `PhononAnimationScene`: phonon animation scene entry
- `CameraContextProvider`: optional shared camera state
- `SceneToolbar`: fullscreen, settings, reset, image capture, and export controls

### 2. Shared Glue Layer

`sceneComponentShared.ts` centralizes shared scene lifecycle, camera synchronization, settings-panel dismissal behavior, and child-panel extraction. This prevents three viewer entry points from drifting in lifecycle behavior.

### 3. Scene Runtime Layer

`Scene.ts` owns the Three.js runtime. It coordinates scene construction, rendering, selection, animation, resizing, controls, export, and disposal boundaries.

### 4. Focused Scene Modules

- `scene-graph`: builds and replaces scene content
- `scene-controls`: user camera controls
- `scene-hit-test`: raycasting and pointer-space preparation
- `scene-interaction`: hover, click, cursor, and tooltip dispatch
- `selection-controller`: selection and outline state
- `scene-object-registry`: object and interaction indexes
- `scene-camera`: framing and camera application
- `sceneExport`: image and scene export requests

### 5. Three Object Construction and Animation

The builders construct and update spheres, cylinders, lines, arrows, surfaces, labels, and animation data. The goal is to keep Three.js resource ownership explicit during object replacement and disposal.

## Runtime Flow

1. The host generates or fetches `Scene JSON`.
2. A React viewer component initializes its runtime through the shared lifecycle path.
3. The runtime attaches a renderer, controls, scene graph, and optional inset view to the mount node.
4. Changes to `data` call the scene graph build path.
5. The runtime creates or updates Three.js objects.
6. Interactive objects, tooltip targets, and outline targets are registered in the object registry.
7. The render loop draws the main scene, labels, outline, and optional inset view.
8. Updates and teardown cancel pending work, detach listeners, dispose owned resources, and release renderer-related objects.

## Performance Design and Maintained Optimizations

The package applies focused optimizations where they reduce repeated work without reducing visual fidelity.

### Fullscreen Reattachment Instead of Runtime Reconstruction

Fullscreen changes reattach the existing canvas and CSS2D nodes to the new mount node. The `Scene`, renderer, controls, and current viewer state remain alive, avoiding unnecessary GPU reallocation and visual flicker.

### ResizeObserver-Based Sizing

Sizing is driven by `ResizeObserver` rather than scattered window resize paths. Size updates are coalesced and applied to the camera and renderer together.

### Cached Viewport State

The main viewport and scissor state are cached to prevent redundant state setup during stable rendering. Inset rendering restores the primary rendering state explicitly.

### Dirty-Driven Outline Updates

Selection outline work is performed only when selection or visibility changes. A static camera and static selection do not cause unnecessary outline recomputation.

### Batched Geometry With Precise Picking

Eligible static spheres and bond segments share geometry and material through `InstancedMesh`. Raycast results retain `instanceId`, so instance-level picking and outlines do not require splitting every atom or bond into a separate Three.js node. Animation, per-item styling, and other incompatible objects use the individual fallback path.

### Visibility and Selection Consistency

Visibility toggles remove selections that are no longer renderable and mark the outline state dirty. This keeps selection, outline, inset rendering, and visibility in sync.

### High-Frequency Interaction Scheduling

Pointer movement stores the latest coordinates and processes hit testing at most once per animation frame. Scratch vectors and candidate registries reduce transient allocation and duplicate raycast paths.

### Resource Ownership and Disposal

Shared Three.js resources are marked separately from scene-owned resources. On replacement or teardown, the runtime releases owned geometries, materials, listeners, timers, animation frames, controls, and renderer resources without disposing shared objects too early.

### Benchmarking Policy

The repository includes repeatable benchmark scripts for large static scenes, high-frequency hover input, repeated scene replacement, and real-world crystal workflows (multi-layer structures, incremental `updateSettings`, and multi-point `highlights`). Reports record a protocol fingerprint and retain raw JSON for audit and regression work. Results should be compared only when old and current implementations use the same benchmark contract and runtime conditions.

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

## Interaction and Presentation

### Toolbar

The standard toolbar exposes fullscreen, settings, reset camera, image/3D model capture, and structure export actions. Tooltip text is customizable through `texts`.

All default toolbar icons are built-in zero-dependency inline SVGs (no icon library required). Any individual toolbar slot (`enterFullScreen`, `exitFullScreen`, `settings`, `resetCamera`, `captureImage`, `exportingImage`, `exportFile`) can be overridden with any `ReactNode` via `icons?: Partial<CrystalToolkitSceneIcons>`.

### Selection and Highlighting

Objects can be selectable, clickable, and tooltip-enabled. The runtime keeps an interactive registry so one hit-test result can serve selection, tooltip, and cursor decisions. Use `selectionMode: 'object'` for the historical whole-object behavior or `selectionMode: 'instance'` for a single entry in an instanced batch. Instance-level outlines do not change the `onObjectClicked` JSON callback shape.

### Animation

Static, slider, playback, and phonon animation paths share lifecycle and camera behavior where possible. Animation-specific state remains isolated from the static scene path.

### Settings Panels and Portaled Select Menus

The settings panel is a host slot. It supports portaled select menus without treating a menu selection or an in-panel menu dismissal as a viewer panel click-away. A click outside the panel closes the panel; a click inside it only dismisses the relevant select menu when appropriate.

### Export

Image capture (`PNG`) and lazy-loaded 3D model exports (`GLTF`, `GLB`, `USDZ`) can originate from the toolbar or from host-controlled props, with a built-in toolbar spinner and duplicate-click guard while exporting.

- **Direct PNG download**: When `setProps` is omitted, clicking PNG automatically triggers a browser download. Hosts that pass `setProps` (for example, to handle `fileOptions` structure exports) remain backward-compatible and can pass `autoDownloadPng` to opt into direct PNG downloads.
- **Export lifecycle callback**: Pass `onExportStatusChange` (`{ status: 'start' | 'success' | 'error', filetype, filename, error? }`) to drive host toast or progress UIs.
- **Host file exports**: File names (`exportFilePrefix`, `exportFileNames`) and custom structure export menu entries (`fileOptions` + `showExportButton`) remain host-configurable.

## Styling and Host Overrides

The package exposes CSS from `@zetamat-ai/matsci-crystal-viewer-kit/style.css`. Host applications can apply scoped overrides to match their product themes and layout rules.

Recommended host responsibilities:

- keep the viewer in a stable-size container
- load the package stylesheet once
- scope color, toolbar, settings-panel, and fullscreen overrides under the host viewer root
- keep host-specific labels and forms in the host application instead of modifying the viewer runtime

## Export Capabilities

### Viewer-Level Export

- image capture through the renderer
- scene file export through configured file options
- host-triggered export through external request props

### Host-Level Export

The host should own domain-specific exports, backend artifact URLs, permission checks, audit records, and download lifecycle UI.

## Host Integration Guidance

### Generate Scene JSON Upstream

Keep CIF conversion, structure normalization, and expensive domain calculation in the host application or backend. The viewer should receive a rendering-ready scene payload.

### Lazy-Load the Viewer When It Is Not Needed Immediately

Because Three.js is a heavyweight dependency, hosts should use `lazy`, `Suspense`, and an error boundary when the viewer is below the initial viewport or behind a detail dialog.

### Deduplicate React and Three.js

Use the declared peer dependencies. Do not bundle a second React, React DOM, or Three.js instance into the host application.

### Keep Dense Business Configuration in the Host

The viewer exposes slots and callbacks. Product-specific forms, records, permissions, long-running status, and data fetching should remain outside the package.

## Development Commands

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm storybook
pnpm build-storybook
pnpm release:pack
```

- `build` cleans `dist`, runs Rollup, and prepares style artifacts.
- `storybook` starts the standalone component demonstration surface for screenshot and regression checks.
- `build-storybook` produces a static demonstration site.
- `prepack` is configured, so `npm pack` and `npm publish` build the package automatically.

### Storybook and Structure Fixtures

The repository contains a minimal Storybook surface with package-level `simple-scene` fixtures and local static `Scene JSON` fixtures for real structures. The stories are offline and do not depend on runtime service requests, tokens, proxies, or a structure-service endpoint.

## Release

Common commands:

```bash
pnpm release:prepare patch
pnpm release:prepare 0.3.3 --notes "Describe the release"
pnpm release:publish:npm
pnpm release:publish:mirror
pnpm release minor --notes-file ./release-notes.md
```

- **Open-source npm release (`@zetamat-ai/matsci-crystal-viewer-kit`)**: Recommended via GitHub Actions (`.github/workflows/publish-npm.yml`) by pushing a version tag `v<version>` (matching `package.json`) or triggering the workflow manually.
- **Custom/private mirror release**: Copy `.env.publish.example` to `.env.publish.local` (gitignored), configure `MIRROR_REGISTRY` / `MIRROR_SCOPE` / `MIRROR_NPMRC`, and run `pnpm release:publish:mirror`.

The release script updates the version, writes `CHANGELOG.md`, runs build and pre-publish checks, and publishes via a clean staging directory without mutating the repository's `package.json`. See [package.json](./package.json) for the default public npm configuration.

## Contributing

We warmly welcome **Stars**, **Issues**, and **Pull Requests**!

If you enjoy using this package or find it useful in your research or product, please star the [GitHub repository](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) to support the project.

Useful contribution areas include:

- bug fixes and regression tests
- documentation improvements and live examples
- accessibility and interaction polish
- performance enhancements
- internationalization (i18n) support

Please read our [Contributing Guide](./CONTRIBUTING.md) ([中文贡献指南](./CONTRIBUTING.zh-CN.md)) for development setup, code checks, commit conventions, and PR guidelines. For larger behavioral or API changes, opening an [Issue](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit/issues) first is recommended.

## License

This project is licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) (`LicenseRef-MITNC-1.0`).
Portions of the component design and scene concepts are derived from [materialsproject/mp-react-components](https://github.com/materialsproject/mp-react-components); please also respect the upstream repository's license and notices.
