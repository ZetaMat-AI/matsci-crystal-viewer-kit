import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CameraContextProvider,
  CrystalToolkitScene,
  DEFAULT_SCENE_TOOLBAR_ORDER,
  type SceneToolbarAction,
} from '../index'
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

const TOOLBAR_ACTION_LABELS: Record<SceneToolbarAction, { en: string; 'zh-CN': string }> = {
  expand: { en: 'Full screen', 'zh-CN': '全屏查看' },
  settings: { en: 'Settings panel', 'zh-CN': '显示设置' },
  measurement: { en: 'Measurement', 'zh-CN': '键长/键角测量' },
  resetCamera: { en: 'Reset camera', 'zh-CN': '重置视角' },
  captureImage: { en: 'Capture / 3D export', 'zh-CN': '截图与 3D 导出' },
  exportFile: { en: 'Export file (CIF/POSCAR)', 'zh-CN': '导出结构文件' },
}

function ToolbarOrderAndOverflowDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const fixture = demoFixtures[0]

  const [order, setOrder] = useState<SceneToolbarAction[]>([
    'measurement',
    'expand',
    'resetCamera',
    'settings',
    'captureImage',
    'exportFile',
  ])
  const [maxVisible, setMaxVisible] = useState<number>(3)

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= order.length) return
    setOrder((prev) => {
      const next = prev.slice()
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  return (
    <StoryShell
      badge={t({
        en: 'Customizable Toolbar Order & Overflow Flyout',
        'zh-CN': '工具栏自由排序与折叠侧边弹出',
      })}
      title={t({
        en: 'Toolbar Order & Hover Overflow (`toolbarOrder` / `toolbarMaxVisible`)',
        'zh-CN': '工具栏顺序自定义与「…」悬停侧边弹出',
      })}
      subtitle={t({
        en: 'Reorder toolbar actions freely with `toolbarOrder`, and limit directly visible buttons with `toolbarMaxVisible` — extra actions collapse into `…` and fly out horizontally on hover.',
        'zh-CN':
          '通过 `toolbarOrder` 自由调整操作栏顺序，配合 `toolbarMaxVisible` 指定默认展示数量，超出项自动收纳至「…」按钮中，鼠标悬停即向左侧平滑弹出。',
      })}
    >
      <div className="mcv-showcase-split">
        <aside className="mcv-story-card">
          <div className="mcv-control-panel">
            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({
                  en: `Default Visible Buttons (toolbarMaxVisible: ${maxVisible === 6 ? 'All' : maxVisible})`,
                  'zh-CN': `默认直接展示数量（toolbarMaxVisible：${maxVisible === 6 ? '全部' : maxVisible}）`,
                })}
              </span>
              <div className="mcv-range-row">
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={maxVisible}
                  onChange={(event) => setMaxVisible(Number(event.target.value))}
                />
                <span className="mcv-range-value">
                  {maxVisible === 6 ? t({ en: 'All', 'zh-CN': '全部' }) : maxVisible}
                </span>
              </div>
              <div className="mcv-chip-row">
                <button
                  type="button"
                  className="mcv-chip"
                  onClick={() => {
                    setOrder(['measurement', 'expand', 'resetCamera', 'settings', 'captureImage', 'exportFile'])
                    setMaxVisible(3)
                  }}
                >
                  {t({ en: 'Preset: 3 + More', 'zh-CN': '预设：显示 3 个 + …' })}
                </button>
                <button
                  type="button"
                  className="mcv-chip"
                  onClick={() => {
                    setOrder([...DEFAULT_SCENE_TOOLBAR_ORDER])
                    setMaxVisible(2)
                  }}
                >
                  {t({ en: 'Preset: 2 + More', 'zh-CN': '预设：显示 2 个 + …' })}
                </button>
                <button
                  type="button"
                  className="mcv-chip"
                  onClick={() => {
                    setOrder([...DEFAULT_SCENE_TOOLBAR_ORDER])
                    setMaxVisible(6)
                  }}
                >
                  {t({ en: 'Show All', 'zh-CN': '全部展开' })}
                </button>
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Action Order (toolbarOrder)', 'zh-CN': '操作项顺序（点击上下调整）' })}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {order.map((action, index) => {
                  const collapsed = maxVisible < 6 && index >= maxVisible
                  return (
                    <div
                      key={action}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 10px',
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                        background: collapsed ? '#f8fafc' : '#ffffff',
                        fontSize: 12,
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                          {index + 1}.
                        </span>
                        <span style={{ color: '#0f172a', fontWeight: 500 }}>
                          {t(TOOLBAR_ACTION_LABELS[action])}
                        </span>
                        {collapsed && (
                          <span
                            style={{
                              fontSize: 10,
                              padding: '1px 5px',
                              borderRadius: 4,
                              background: '#e2e8f0',
                              color: '#475569',
                            }}
                          >
                            …
                          </span>
                        )}
                      </span>
                      <span style={{ display: 'inline-flex', gap: 4 }}>
                        <button
                          type="button"
                          className="mcv-chip"
                          disabled={index === 0}
                          onClick={() => moveItem(index, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="mcv-chip"
                          disabled={index === order.length - 1}
                          onClick={() => moveItem(index, 1)}
                        >
                          ↓
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Current Props', 'zh-CN': '当前配置代码' })}
              </span>
              <pre className="mcv-code-box">
                {JSON.stringify(
                  {
                    toolbarOrder: order,
                    toolbarMaxVisible: maxVisible === 6 ? undefined : maxVisible,
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          </div>
        </aside>

        <section className="mcv-story-card">
          <div className="mcv-story-card-header">
            <h2 className="mcv-story-card-title">{fixture.formula}</h2>
            <p className="mcv-story-card-subtitle">
              {t({
                en: 'Hover over the `…` button at the bottom of the right toolbar to reveal remaining actions horizontally.',
                'zh-CN': '将鼠标移到右侧工具栏底部的「…」按钮上，其余操作项会向左侧横向弹出。',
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
                fileOptions={['CIF', 'POSCAR']}
                showControls
                showExpandButton
                showMeasurementButton
                showImageButton
                showExportButton
                showPositionButton
                toolbarOrder={order}
                toolbarMaxVisible={maxVisible === 6 ? undefined : maxVisible}
              >
                <div className="mcv-slot-settings">
                  <h4>{t({ en: 'Display Settings', 'zh-CN': '显示设置' })}</h4>
                  <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
                    {t({
                      en: 'Settings panel still opens normally even when collapsed into overflow.',
                      'zh-CN': '即使收纳进「…」菜单，点击齿轮依然可以正常展开设置面板。',
                    })}
                  </p>
                </div>
              </CrystalToolkitScene>
            </CameraContextProvider>
          </div>
        </section>
      </div>
    </StoryShell>
  )
}

export const ToolbarOrderAndOverflow: Story = {
  args: {
    data: s2,
  },
  render: () => <ToolbarOrderAndOverflowDemo />,
}
