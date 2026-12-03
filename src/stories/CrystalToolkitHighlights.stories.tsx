import { useMemo, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CameraContextProvider,
  CrystalToolkitScene,
  type SceneHighlightsProp,
} from '../index'
import { s2 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { demoFixtures } from '../demo/fixtureIndex'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import { StoryShell } from './viewerStoryShared'

const meta = {
  title: 'Features/Multi-Point Highlights',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

interface SiteMeta {
  siteIndex: number
  element: string
  color: string
}

function prepareIndexedHighlightFixture(): {
  scene: Record<string, unknown>
  sites: SiteMeta[]
} {
  const baseScene = structuredClone(demoFixtures[0].payload.scene) as Record<string, any>
  const siteMap = new Map<number, SiteMeta>()

  const walk = (node: any) => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'spheres' && typeof node.tooltip === 'string') {
      const match = node.tooltip.match(/index:(\d+)/)
      if (match) {
        const idx = Number(match[1])
        node._meta = [{ atom_idx: idx }]
        if (!siteMap.has(idx)) {
          const element = node.tooltip.split(/\s+/)[0] || 'Atom'
          siteMap.set(idx, {
            siteIndex: idx,
            element,
            color: typeof node.color === 'string' ? node.color : '#3b82f6',
          })
        }
      }
    }
    if (Array.isArray(node.contents)) {
      for (const child of node.contents) {
        walk(child)
      }
    }
  }

  walk(baseScene)
  const sites = [...siteMap.values()].sort((a, b) => a.siteIndex - b.siteIndex)
  return { scene: baseScene, sites }
}

const HIGHLIGHT_COLORS = [
  { hex: '#2563eb', name: 'Blue' },
  { hex: '#e11d48', name: 'Rose' },
  { hex: '#059669', name: 'Emerald' },
  { hex: '#d97706', name: 'Amber' },
]

function HighlightsDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const { scene, sites } = useMemo(() => prepareIndexedHighlightFixture(), [])

  const [selectedSites, setSelectedSites] = useState<number[]>(() =>
    sites.slice(0, 3).map((s) => s.siteIndex)
  )
  const [haloColor, setHaloColor] = useState('#2563eb')
  const [haloScale, setHaloScale] = useState(1.25)
  const [haloOpacity, setHaloOpacity] = useState(0.85)
  const [showRings, setShowRings] = useState(false)
  const [multiColorMode, setMultiColorMode] = useState(false)

  const toggleSite = (siteIndex: number) => {
    setSelectedSites((prev) =>
      prev.includes(siteIndex)
        ? prev.filter((item) => item !== siteIndex)
        : [...prev, siteIndex].sort((a, b) => a - b)
    )
  }

  const highlights: SceneHighlightsProp = useMemo(() => {
    if (selectedSites.length === 0) {
      return { enabled: true, siteIndices: [] }
    }

    if (multiColorMode) {
      return {
        enabled: true,
        items: selectedSites.map((siteIndex, idx) => {
          const color = HIGHLIGHT_COLORS[idx % HIGHLIGHT_COLORS.length].hex
          return {
            siteIndex,
            style: {
              haloColor: color,
              haloScale,
              haloOpacity,
              ringColor: color,
              ringOpacity: showRings ? 0.85 : 0,
            },
          }
        }),
      }
    }

    return {
      enabled: true,
      siteIndices: selectedSites,
      style: {
        haloColor,
        haloScale,
        haloOpacity,
        ringColor: haloColor,
        ringOpacity: showRings ? 0.85 : 0,
      },
    }
  }, [selectedSites, haloColor, haloScale, haloOpacity, showRings, multiColorMode])

  return (
    <StoryShell
      badge={t({ en: 'Controlled Multi-Site Highlights', 'zh-CN': '按需原子多点高亮' })}
      title={t({ en: 'Multi-Point Atom Highlights', 'zh-CN': '原子多点高亮（highlights）' })}
      subtitle={t({
        en: 'Use the controlled `highlights` prop to highlight multiple atomic sites (and their periodic images) simultaneously with customizable rim halos and optional 3-axis rings.',
        'zh-CN': '通过受控的 `highlights` 属性按需高亮多个原子位点及其周期性等效原子，支持自定义轮廓光晕颜色、缩放、透明度及可选三轴环。',
      })}
    >
      <div className="mcv-showcase-split">
        <aside className="mcv-story-card">
          <div className="mcv-control-panel">
            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Select Atom Sites (Hf3Mn3Ge3)', 'zh-CN': '选择高亮原子位点（Hf3Mn3Ge3）' })}
              </span>
              <div className="mcv-chip-row">
                {sites.map((site) => {
                  const active = selectedSites.includes(site.siteIndex)
                  return (
                    <button
                      key={site.siteIndex}
                      type="button"
                      className={`mcv-chip ${active ? 'is-active' : ''}`}
                      onClick={() => toggleSite(site.siteIndex)}
                    >
                      <span
                        className="mcv-chip-swatch"
                        style={{ backgroundColor: site.color }}
                      />
                      #{site.siteIndex} {site.element}
                    </button>
                  )
                })}
              </div>
              <div className="mcv-chip-row">
                <button
                  type="button"
                  className="mcv-chip"
                  onClick={() => setSelectedSites(sites.slice(0, 4).map((s) => s.siteIndex))}
                >
                  {t({ en: 'First 4 Sites', 'zh-CN': '选中前 4 个位点' })}
                </button>
                <button
                  type="button"
                  className="mcv-chip"
                  onClick={() => setSelectedSites(sites.map((s) => s.siteIndex))}
                >
                  {t({ en: 'Select All', 'zh-CN': '全选' })}
                </button>
                <button
                  type="button"
                  className="mcv-chip"
                  onClick={() => setSelectedSites([])}
                >
                  {t({ en: 'Clear', 'zh-CN': '清空' })}
                </button>
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Highlight Color', 'zh-CN': '高亮配色' })}
              </span>
              <div className="mcv-chip-row">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    className={`mcv-chip ${!multiColorMode && haloColor === c.hex ? 'is-active' : ''}`}
                    onClick={() => {
                      setMultiColorMode(false)
                      setHaloColor(c.hex)
                    }}
                  >
                    <span className="mcv-chip-swatch" style={{ backgroundColor: c.hex }} />
                    {c.name}
                  </button>
                ))}
                <button
                  type="button"
                  className={`mcv-chip ${multiColorMode ? 'is-active' : ''}`}
                  onClick={() => setMultiColorMode((prev) => !prev)}
                >
                  {t({ en: 'Per-Site Colors', 'zh-CN': '每位点独立配色' })}
                </button>
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Halo Scale & Opacity', 'zh-CN': '光晕半径倍率与透明度' })}
              </span>
              <div className="mcv-range-row">
                <input
                  type="range"
                  min={1.08}
                  max={1.6}
                  step={0.02}
                  value={haloScale}
                  onChange={(event) => setHaloScale(Number(event.target.value))}
                />
                <span className="mcv-range-value">{haloScale.toFixed(2)}x</span>
              </div>
              <div className="mcv-range-row">
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={haloOpacity}
                  onChange={(event) => setHaloOpacity(Number(event.target.value))}
                />
                <span className="mcv-range-value">{Math.round(haloOpacity * 100)}%</span>
              </div>
              <label className="mcv-checkbox-item">
                <input
                  type="checkbox"
                  checked={showRings}
                  onChange={(event) => setShowRings(event.target.checked)}
                />
                <span>
                  {t({
                    en: 'Enable 3-axis wireframe rings (ringOpacity > 0)',
                    'zh-CN': '开启三轴正交环指示器（ringOpacity > 0）',
                  })}
                </span>
              </label>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Live `highlights` Prop', 'zh-CN': '当前传入的 `highlights` 配置' })}
              </span>
              <pre className="mcv-code-box">{JSON.stringify(highlights, null, 2)}</pre>
            </div>
          </div>
        </aside>

        <section className="mcv-story-card">
          <div className="mcv-story-card-header">
            <h2 className="mcv-story-card-title">Hf3Mn3Ge3</h2>
            <p className="mcv-story-card-subtitle">
              {t({
                en: `Highlighting ${selectedSites.length} unique site(s) across periodic images.`,
                'zh-CN': `当前已高亮 ${selectedSites.length} 个独立原子位点（自动覆盖晶胞内周期性镜像）。`,
              })}
            </p>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <CrystalToolkitScene
                data={scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                highlights={highlights}
                settings={{
                  renderer: 'webgl',
                  background: '#ffffff',
                  staticScene: true,
                  extractAxis: true,
                  secondaryObjectView: true,
                  defaultZoom: 0.9,
                }}
                inletSize={104}
                inletPadding={18}
                axisView="SW"
                texts={texts}
                showControls
                showExpandButton
                showImageButton
                showExportButton
                showPositionButton
              />
            </CameraContextProvider>
          </div>
        </section>
      </div>
    </StoryShell>
  )
}

export const MultiPointHighlights: Story = {
  args: {
    data: s2,
  },
  render: () => <HighlightsDemo />,
}
