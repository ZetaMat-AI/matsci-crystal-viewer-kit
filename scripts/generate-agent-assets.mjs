import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
const readmeEn = fs.readFileSync(path.join(cwd, 'README.md'), 'utf8');
const changelog = fs.existsSync(path.join(cwd, 'CHANGELOG.md'))
  ? fs.readFileSync(path.join(cwd, 'CHANGELOG.md'), 'utf8')
  : '';

const SITE_BASE = 'https://zetamat-ai.github.io/matsci-crystal-viewer-kit';
const REPO_URL = 'https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit';
const NPM_URL = `https://www.npmjs.com/package/${pkg.name}`;

const args = process.argv.slice(2);
const syncRoot = args.includes('--sync-root');
const outIndex = args.indexOf('--out');
const outDir = outIndex !== -1 && args[outIndex + 1] ? path.resolve(cwd, args[outIndex + 1]) : null;

const llmsTxt = buildLlmsTxt();
const llmsFullTxt = buildLlmsFullTxt();
const sceneSchemaJson = JSON.stringify(buildSceneJsonSchema(), null, 2) + '\n';
const rssXml = buildRssXml();

if (syncRoot || !outDir) {
  fs.writeFileSync(path.join(cwd, 'llms.txt'), llmsTxt, 'utf8');
  fs.writeFileSync(path.join(cwd, 'scene-schema.json'), sceneSchemaJson, 'utf8');
  console.log('Generated root agent assets: llms.txt, scene-schema.json');
}

if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'llms.txt'), llmsTxt, 'utf8');
  fs.writeFileSync(path.join(outDir, 'llms-full.txt'), llmsFullTxt, 'utf8');
  fs.writeFileSync(path.join(outDir, 'scene-schema.json'), sceneSchemaJson, 'utf8');
  fs.writeFileSync(path.join(outDir, 'rss.xml'), rssXml, 'utf8');
  console.log(
    `Generated site agent assets in ${path.relative(cwd, outDir)}: llms.txt, llms-full.txt, scene-schema.json, rss.xml`
  );
}

function buildLlmsTxt() {
  return `# ${pkg.name}

> Modern, high-performance React and Three.js 3D crystal structure viewer toolkit for materials science applications (v${pkg.version}, MIT + NO CLAUDE License (MITNC-1.0)). Extracted from matsci-ui (derived from Materials Project mp-react-components) with modern React 18/19, TypeScript, ESM, instanced rendering, multi-point atom highlights, and scoped CSS styling.

## Install

\`\`\`bash
pnpm add ${pkg.name} three react react-dom
\`\`\`

Peer dependencies: \`react >=18 <20\`, \`react-dom >=18 <20\`, \`three >=0.163.0 <0.190.0\`.

## Subpath Exports

- \`${pkg.name}\`: Full package root export (all viewer components, Scene runtime, types, and default texts)
- \`${pkg.name}/viewer\`: Lightweight static crystal viewer entry (\`CrystalToolkitScene\`, \`CameraContextProvider\`, highlights & text types)
- \`${pkg.name}/animation\`: Animated trajectory and phonon viewers (\`CrystalToolkitAnimationScene\`, \`PhononAnimationScene\`, \`AnimationStyle\`)
- \`${pkg.name}/scene\`: Framework-agnostic Three.js \`Scene\` engine, export helpers, and constants
- \`${pkg.name}/style.css\`: Required package stylesheet (scoped CSS, no Less required)
- \`${pkg.name}/llms.txt\`: This concise LLM guide (bundled inside npm package)
- \`${pkg.name}/scene-schema.json\`: Machine-readable JSON Schema for \`Scene JSON\` and \`highlights\`

## Minimal React Example

\`\`\`tsx
import { CameraContextProvider, CrystalToolkitScene } from '${pkg.name}/viewer';
import '${pkg.name}/style.css';

export function CrystalViewer({ sceneJson }: { sceneJson: Record<string, unknown> }) {
  return (
    <CameraContextProvider>
      <CrystalToolkitScene
        data={sceneJson}
        sceneSize="100%"
        settings={{ background: '#ffffff', staticScene: true, extractAxis: true, defaultZoom: 0.9 }}
        axisView="SW"
        highlights={{ siteIndices: [0, 2], style: { haloColor: '#2563eb' } }}
        showControls
      />
    </CameraContextProvider>
  );
}
\`\`\`

## AI Agent & Machine-Readable Resources

- [Full LLM Context (llms-full.txt)](${SITE_BASE}/llms-full.txt): Complete README, TypeScript prop definitions, highlights API, localization keys, and integration guidance in a single file
- [Scene JSON Schema (scene-schema.json)](${SITE_BASE}/scene-schema.json): JSON Schema for generating and validating crystal Scene JSON payloads and multi-point highlights
- [Release Feed (rss.xml)](${SITE_BASE}/rss.xml): RSS 2.0 changelog feed for tracking package releases

## Interactive Storybook Demos

- [Interactive Playground](${SITE_BASE}/?path=/story/overview-interactive-playground--interactive-playground): Switch crystal structures, scene layers, selection modes, themes, and click callbacks
- [Multi-Point Atom Highlights](${SITE_BASE}/?path=/story/features-multi-point-highlights--multi-point-highlights): Controlled \`highlights\` prop with per-site colors, halos, and 3-axis rings
- [Synchronized Multi-Viewer Camera](${SITE_BASE}/?path=/story/features-synchronized-multi-viewer-camera--synchronized-camera-comparison): Shared \`CameraContextProvider\` across side-by-side structures
- [Animations & Phonons](${SITE_BASE}/?path=/story/features-animations-phonons--animations-and-phonons): \`CrystalToolkitAnimationScene\` and \`PhononAnimationScene\` playback & slider modes
- [Custom Panels & Theming](${SITE_BASE}/?path=/story/features-custom-panels-theming--custom-panels-and-theming): Settings panel slot, \`bottomPanel\` legend, i18n \`texts\`, and dark/light CSS themes
- [Real Crystal Structures Gallery](${SITE_BASE}/?path=/story/gallery-real-crystal-structures--real-structure-fixtures): 6 offline inorganic crystal structures
- [Primitives & Surfaces](${SITE_BASE}/?path=/story/gallery-primitives-surfaces--primitives-and-surfaces): Atoms, polyhedra, and 3D Fermi surface mesh

## Links

- [GitHub Repository](${REPO_URL})
- [npm Package](${NPM_URL})
- [Companion Package: @zetamat-ai/matsci-search-periodic-kit](https://github.com/ZetaMat-AI/matsci-search-periodic-kit)
`;
}

function buildLlmsFullTxt() {
  const viewportTypes = readOptional('src/components/crystal-toolkit/SceneViewport.tsx', 38, 76);
  const controlTexts = readOptional('src/components/crystal-toolkit/sceneControlTexts.ts');
  const controlIcons = readOptional('src/components/icons/SceneIcons.tsx', 117, 129);
  const highlightTypes = readOptional('src/components/crystal-toolkit/scene/highlight-controller.ts', 18, 78);
  const exportTypes = readOptional('src/components/crystal-toolkit/sceneExport.ts', 6, 20);

  return `${buildLlmsTxt()}

---

# Core TypeScript Interfaces

## SceneViewportCommonProps (CrystalToolkitScene / CrystalToolkitAnimationScene / PhononAnimationScene)

\`\`\`ts
${viewportTypes}
\`\`\`

## CrystalToolkitSceneTexts (i18n Toolbar Labels)

\`\`\`ts
${controlTexts}
\`\`\`

## CrystalToolkitSceneIcons (Optional Toolbar Icon Overrides)

\`\`\`ts
${controlIcons}
\`\`\`

## SceneHighlightsProp (Controlled Multi-Point Atom Highlights)

\`\`\`ts
${highlightTypes}
\`\`\`

## SceneExport Types

\`\`\`ts
${exportTypes}
\`\`\`

---

# Full Documentation (README.md)

${readmeEn.trim()}

---

# Recent Changelog

${changelog.trim().slice(0, 6000)}
`;
}

function buildSceneJsonSchema() {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${SITE_BASE}/scene-schema.json`,
    title: 'MatSci Crystal Viewer Scene JSON & Highlights Schema',
    description:
      'Machine-readable schema for Scene JSON payloads and controlled multi-point highlights accepted by @zetamat-ai/matsci-crystal-viewer-kit.',
    type: 'object',
    required: ['name', 'contents'],
    properties: {
      name: {
        type: 'string',
        description: 'Unique root name of the scene (e.g. "StructureMoleculeComponentScene").'
      },
      origin: {
        $ref: '#/$defs/vec3',
        description: 'Optional world-space origin offset [x, y, z].'
      },
      visible: {
        type: 'boolean',
        default: true
      },
      app: {
        type: 'string',
        description: 'Set to "phonon" when supplying phonon eigenvector animation fields.'
      },
      amplitude: { type: 'number' },
      omega: { type: 'number' },
      velocity: { type: 'number' },
      phases: { type: 'array', items: { type: 'number' } },
      contents: {
        type: 'array',
        items: { $ref: '#/$defs/sceneNode' }
      }
    },
    $defs: {
      vec3: {
        type: 'array',
        items: { type: 'number' },
        minItems: 3,
        maxItems: 3
      },
      positionPair: {
        type: 'array',
        items: { $ref: '#/$defs/vec3' },
        minItems: 2,
        maxItems: 2
      },
      sceneNode: {
        oneOf: [{ $ref: '#/$defs/groupNode' }, { $ref: '#/$defs/primitiveNode' }]
      },
      groupNode: {
        type: 'object',
        required: ['contents'],
        properties: {
          name: { type: 'string' },
          origin: { $ref: '#/$defs/vec3' },
          visible: { type: 'boolean' },
          contents: {
            type: 'array',
            items: { $ref: '#/$defs/sceneNode' }
          }
        }
      },
      primitiveNode: {
        type: 'object',
        required: ['type'],
        properties: {
          type: {
            type: 'string',
            enum: [
              'spheres',
              'cylinders',
              'lines',
              'arrows',
              'convex',
              'surface',
              'labels',
              'ellipsoids',
              'bezier',
              'cubes'
            ]
          },
          name: { type: 'string' },
          color: { type: 'string', description: 'CSS hex color string, e.g. "#4dc2ff".' },
          opacity: { type: 'number', minimum: 0, maximum: 1 },
          radius: { type: 'number', exclusiveMinimum: 0 },
          positions: {
            oneOf: [
              { type: 'array', items: { $ref: '#/$defs/vec3' } },
              { type: 'array', items: { type: 'number' } }
            ]
          },
          positionPairs: {
            type: 'array',
            items: { $ref: '#/$defs/positionPair' }
          },
          tooltip: { type: 'string' },
          clickable: { type: 'boolean' },
          visible: { type: 'boolean' },
          atomNumber: { type: 'integer', minimum: 1 },
          _meta: {
            description: 'Optional site metadata (e.g. [{ atom_idx: 0 }]) used by highlights matching.'
          }
        }
      },
      highlightStyle: {
        type: 'object',
        properties: {
          haloColor: { type: 'string', default: '#2563eb' },
          haloOpacity: { type: 'number', minimum: 0, maximum: 1, default: 0.82 },
          haloScale: { type: 'number', exclusiveMinimum: 0, default: 1.22 },
          ringColor: { type: 'string', default: '#2563eb' },
          ringScale: { type: 'number', exclusiveMinimum: 0, default: 1.32 },
          ringOpacity: { type: 'number', minimum: 0, maximum: 1, default: 0 }
        }
      },
      highlightsConfig: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean', default: true },
          siteIndices: { type: 'array', items: { type: 'integer', minimum: 0 } },
          objectNames: { type: 'array', items: { type: 'string' } },
          suppressSelectionIndicator: { type: 'boolean', default: true },
          style: { $ref: '#/$defs/highlightStyle' },
          items: {
            type: 'array',
            items: {
              oneOf: [
                { type: 'integer', minimum: 0 },
                {
                  type: 'object',
                  properties: {
                    siteIndex: { type: 'integer', minimum: 0 },
                    objectName: { type: 'string' },
                    objectId: { type: 'string' },
                    style: { $ref: '#/$defs/highlightStyle' }
                  }
                }
              ]
            }
          }
        }
      }
    }
  };
}

function buildRssXml() {
  const entries = parseChangelogEntries(changelog);
  const lastBuildDate = entries[0]?.pubDate ?? new Date().toUTCString();
  const itemsXml = entries
    .map(
      (entry) => `    <item>
      <title>${escapeXml(`${pkg.name} v${entry.version}`)}</title>
      <link>${escapeXml(`${REPO_URL}/releases/tag/v${entry.version}`)}</link>
      <guid isPermaLink="false">${escapeXml(`${pkg.name}@${entry.version}`)}</guid>
      <pubDate>${escapeXml(entry.pubDate)}</pubDate>
      <description>${escapeXml(entry.summary)}</description>
    </item>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${pkg.name} Releases`)}</title>
    <link>${escapeXml(SITE_BASE)}/</link>
    <atom:link href="${escapeXml(`${SITE_BASE}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(pkg.description)}</description>
    <language>en</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}

function parseChangelogEntries(markdown) {
  const entries = [];
  const regex = /^##\s+([^\s]+)\s+-\s+(\d{4}-\d{2}-\d{2})\s*$([\s\S]*?)(?=^##\s+|\Z)/gm;
  // Normalize with a trailing sentinel for simple section splitting
  const sections = markdown.split(/^##\s+/m).slice(1);
  for (const section of sections) {
    const firstNewline = section.indexOf('\n');
    if (firstNewline === -1) continue;
    const header = section.slice(0, firstNewline).trim();
    const match = header.match(/^([^\s]+)\s+-\s+(\d{4}-\d{2}-\d{2})$/);
    if (!match) continue;
    const version = match[1];
    const dateStr = match[2];
    const bodyLines = section
      .slice(firstNewline + 1)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- '))
      .map((line) => line.slice(2).trim());
    const date = new Date(`${dateStr}T00:00:00Z`);
    entries.push({
      version,
      pubDate: Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString(),
      summary: bodyLines.join(' | ') || `Release ${pkg.name} v${version}`
    });
  }
  void regex;
  return entries.slice(0, 30);
}

function readOptional(relPath, startLine, endLine) {
  const absPath = path.join(cwd, relPath);
  if (!fs.existsSync(absPath)) {
    return '';
  }
  const lines = fs.readFileSync(absPath, 'utf8').split('\n');
  if (startLine != null && endLine != null) {
    return lines.slice(startLine - 1, endLine).join('\n').trim();
  }
  return lines.join('\n').trim();
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
