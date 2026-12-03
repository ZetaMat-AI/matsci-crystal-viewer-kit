import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CameraContextProvider, CrystalToolkitScene } from '../index'
import { s2 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { demoFixtures } from '../demo/fixtureIndex'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import { StoryShell } from './viewerStoryShared'

const meta = {
  title: 'Features/Custom Panels & Theming',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

function CustomizationDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const [showBonds, setShowBonds] = useState(true)
  const [showPolyhedra, setShowPolyhedra] = useState(true)
  const [showUnitCell, setShowUnitCell] = useState(true)
  const [zoom, setZoom] = useState(0.9)

  const fixture = demoFixtures[0] // Hf3Mn3Ge3

  const legendPanel = (
    <div className="mcv-slot-legend">
      <span className="mcv-slot-legend-item">
        <span className="mcv-chip-swatch" style={{ backgroundColor: '#4dc2ff' }} />
        Hf (3)
      </span>
      <span className="mcv-slot-legend-item">
        <span className="mcv-chip-swatch" style={{ backgroundColor: '#9c7ac7' }} />
        Mn (3)
      </span>
      <span className="mcv-slot-legend-item">
        <span className="mcv-chip-swatch" style={{ backgroundColor: '#668f8f' }} />
        Ge (3)
      </span>
    </div>
  )

  return (
    <StoryShell
      badge={t({
        en: 'Host Extensibility · Slots & CSS Themes',
        'zh-CN': '宿主扩展性 · 插槽与主题定制',
      })}
      title={t({ en: 'Custom Panels, Legend & Theming', 'zh-CN': '自定义设置面板、图例与主题覆盖' })}
      subtitle={t({
        en: 'Pass custom settings and legend panels via `children` or `bottomPanel`, localize toolbar tooltips with `texts`, and style viewers cleanly via scoped CSS classes.',
        'zh-CN': '通过 `children` 或 `bottomPanel` 挂载宿主自定义设置面板与元素图例，通过 `texts` 适配多语言工具栏提示，并通过作用域 CSS 轻松定制深浅主题。',
      })}
    >
      <div className="mcv-story-grid-2">
        <section className="mcv-story-card mcv-theme-teal">
          <div className="mcv-story-card-header">
            <h2 className="mcv-story-card-title">
              {t({ en: 'Settings Panel + Legend Slots', 'zh-CN': '可插拔设置面板 + 底部图例' })}
            </h2>
            <p className="mcv-story-card-subtitle">
              {t({
                en: 'Click the gear icon in the viewer toolbar to open the host-provided settings panel.',
                'zh-CN': '点击查看器工具栏中的齿轮图标，即可展开宿主注入的自定义设置面板。',
              })}
            </p>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <CrystalToolkitScene
                data={fixture.payload.scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                settings={{
                  renderer: 'webgl',
                  background: '#f8fafc',
                  staticScene: true,
                  extractAxis: true,
                  secondaryObjectView: true,
                  defaultZoom: zoom,
                }}
                toggleVisibility={{
                  bonds: showBonds ? 1 : 0,
                  polyhedra: showPolyhedra ? 1 : 0,
                  unit_cell: showUnitCell ? 1 : 0,
                }}
                inletSize={96}
                inletPadding={16}
                axisView="SW"
                texts={texts}
                showControls
                showExpandButton
                showImageButton
                showExportButton
                showPositionButton
              >
                <div className="mcv-slot-settings">
                  <h4>{t({ en: 'Host Display Options', 'zh-CN': '宿主显示配置' })}</h4>
                  <label className="mcv-checkbox-item">
                    <input
                      type="checkbox"
                      checked={showBonds}
                      onChange={(event) => setShowBonds(event.target.checked)}
                    />
                    <span>{t({ en: 'Show Bonds', 'zh-CN': '显示化学键' })}</span>
                  </label>
                  <label className="mcv-checkbox-item">
                    <input
                      type="checkbox"
                      checked={showPolyhedra}
                      onChange={(event) => setShowPolyhedra(event.target.checked)}
                    />
                    <span>{t({ en: 'Show Polyhedra', 'zh-CN': '显示配位多面体' })}</span>
                  </label>
                  <label className="mcv-checkbox-item">
                    <input
                      type="checkbox"
                      checked={showUnitCell}
                      onChange={(event) => setShowUnitCell(event.target.checked)}
                    />
                    <span>{t({ en: 'Show Unit Cell', 'zh-CN': '显示晶胞框' })}</span>
                  </label>
                  <div className="mcv-range-row">
                    <span>{t({ en: 'Zoom', 'zh-CN': '缩放' })}</span>
                    <input
                      type="range"
                      min={0.6}
                      max={1.3}
                      step={0.05}
                      value={zoom}
                      onChange={(event) => setZoom(Number(event.target.value))}
                    />
                    <span className="mcv-range-value">{zoom.toFixed(2)}x</span>
                  </div>
                </div>
                {legendPanel}
              </CrystalToolkitScene>
            </CameraContextProvider>
          </div>
        </section>

        <section className="mcv-story-card mcv-theme-dark">
          <div className="mcv-story-card-header">
            <h2 className="mcv-story-card-title">
              {t({ en: 'Dark Studio + Read-Only Legend', 'zh-CN': '暗室主题 + 仅图例模式 (bottomPanel)' })}
            </h2>
            <p className="mcv-story-card-subtitle">
              {t({
                en: 'Uses `bottomPanel` without a settings drawer and customizes canvas background to dark slate.',
                'zh-CN': '直接通过 `bottomPanel` 挂载只读元素图例（不显示设置按钮），并切换为暗色背景。',
              })}
            </p>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <CrystalToolkitScene
                data={fixture.payload.scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                bottomPanel={legendPanel}
                settings={{
                  renderer: 'webgl',
                  background: '#0f172a',
                  staticScene: true,
                  extractAxis: true,
                  secondaryObjectView: true,
                  defaultZoom: 0.9,
                }}
                inletSize={96}
                inletPadding={16}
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

export const CustomPanelsAndTheming: Story = {
  args: {
    data: s2,
  },
  render: () => <CustomizationDemo />,
}
