import { useMemo, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CameraContextProvider,
  CrystalToolkitScene,
  type PrimitiveMode,
  type SelectionMode,
} from '../index'
import { s2 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { surfaceJson } from '../components/crystal-toolkit/fixtures/surface-scene'
import { demoFixtures } from '../demo/fixtureIndex'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import { StoryShell } from './viewerStoryShared'

const meta = {
  title: 'Overview/Interactive Playground',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

interface PlaygroundStructureOption {
  id: string
  label: string
  scene: Record<string, unknown>
}

const STRUCTURE_OPTIONS: PlaygroundStructureOption[] = [
  ...demoFixtures
    .filter((item) => Boolean(item.payload.scene))
    .map((item) => ({
      id: item.id,
      label: item.formula,
      scene: item.payload.scene as Record<string, unknown>,
    })),
  {
    id: 'ifermi',
    label: 'iFermi Surface',
    scene: surfaceJson as Record<string, unknown>,
  },
]

const BACKGROUND_PRESETS = [
  { id: 'light', color: '#ffffff', label: { en: 'Pure White', 'zh-CN': '纯白背景' } },
  { id: 'slate', color: '#f1f5f9', label: { en: 'Soft Slate', 'zh-CN': '浅灰实验室' } },
  { id: 'dark', color: '#0f172a', label: { en: 'Dark Studio', 'zh-CN': '深色暗室' } },
] as const

const AXIS_POSITIONS = ['SW', 'SE', 'NW', 'NE', 'HIDDEN'] as const

function extractLayerNames(scene: Record<string, unknown>): string[] {
  const contents = Array.isArray(scene.contents) ? scene.contents : []
  const names: string[] = []
  for (const item of contents) {
    if (item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string') {
      const name = (item as { name: string }).name
      if (name !== 'axes' && !names.includes(name)) {
        names.push(name)
      }
    }
  }
  return names
}

function InteractivePlaygroundView() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)

  const [selectedId, setSelectedId] = useState(STRUCTURE_OPTIONS[0].id)
  const [background, setBackground] = useState<string>('#ffffff')
  const [axisView, setAxisView] = useState<(typeof AXIS_POSITIONS)[number]>('SW')
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('instance')
  const [selectionIndicator, setSelectionIndicator] = useState<'outline' | 'screen-box'>('outline')
  const [sphereMode, setSphereMode] = useState<PrimitiveMode>('instanced')
  const [defaultZoom, setDefaultZoom] = useState(0.9)
  const [hiddenLayers, setHiddenLayers] = useState<Record<string, boolean>>({})
  const [clickedObjects, setClickedObjects] = useState<unknown>(null)
  const [lastExportEvent, setLastExportEvent] = useState<string>('')

  const activeStructure = useMemo(
    () => STRUCTURE_OPTIONS.find((item) => item.id === selectedId) ?? STRUCTURE_OPTIONS[0],
    [selectedId]
  )

  const layerNames = useMemo(
    () => extractLayerNames(activeStructure.scene),
    [activeStructure.scene]
  )

  const toggleVisibility = useMemo(() => {
    const map: Record<string, number> = {}
    for (const name of layerNames) {
      map[name] = hiddenLayers[name] ? 0 : 1
    }
    return map
  }, [layerNames, hiddenLayers])

  const isDark = background === '#0f172a'

  return (
    <StoryShell
      badge={t({
        en: '@zetamat-ai/matsci-crystal-viewer-kit · Interactive Demo',
        'zh-CN': '@zetamat-ai/matsci-crystal-viewer-kit · 交互演练场',
      })}
      title={t({
        en: 'Crystal Viewer Interactive Playground',
        'zh-CN': '晶体结构查看器交互演练场',
      })}
      subtitle={t({
        en: 'Switch crystal structures, toggle scene layers, test selection modes, inspect click callbacks, and try host export menus in real time.',
        'zh-CN': '实时切换晶体结构、控制场景图层显隐、切换拾取模式、查看原子点击事件负载，并体验宿主自定义导出菜单。',
      })}
    >
      <div className="mcv-showcase-split">
        <aside className="mcv-story-card">
          <div className="mcv-control-panel">
            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Crystal Structure', 'zh-CN': '选择晶体结构' })}
              </span>
              <div className="mcv-chip-row">
                {STRUCTURE_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mcv-chip ${selectedId === item.id ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedId(item.id)
                      setHiddenLayers({})
                      setClickedObjects(null)
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Canvas Background', 'zh-CN': '画布背景主题' })}
              </span>
              <div className="mcv-chip-row">
                {BACKGROUND_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`mcv-chip ${background === preset.color ? 'is-active' : ''}`}
                    onClick={() => setBackground(preset.color)}
                  >
                    <span
                      className="mcv-chip-swatch"
                      style={{ backgroundColor: preset.color }}
                    />
                    {t(preset.label)}
                  </button>
                ))}
              </div>
            </div>

            {layerNames.length > 0 ? (
              <div className="mcv-control-group">
                <span className="mcv-control-label">
                  {t({ en: 'Scene Layers (toggleVisibility)', 'zh-CN': '图层显隐控制 (toggleVisibility)' })}
                </span>
                <div className="mcv-checkbox-list">
                  {layerNames.map((name) => (
                    <label key={name} className="mcv-checkbox-item">
                      <input
                        type="checkbox"
                        checked={!hiddenLayers[name]}
                        onChange={(event) =>
                          setHiddenLayers((prev) => ({
                            ...prev,
                            [name]: !event.target.checked,
                          }))
                        }
                      />
                      <span>{name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Selection Mode & Indicator', 'zh-CN': '选中模式与指示样式' })}
              </span>
              <div className="mcv-chip-row">
                {(['instance', 'object'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`mcv-chip ${selectionMode === mode ? 'is-active' : ''}`}
                    onClick={() => setSelectionMode(mode)}
                  >
                    {mode}
                  </button>
                ))}
                {(['outline', 'screen-box'] as const).map((indicator) => (
                  <button
                    key={indicator}
                    type="button"
                    className={`mcv-chip ${selectionIndicator === indicator ? 'is-active' : ''}`}
                    onClick={() => setSelectionIndicator(indicator)}
                  >
                    {indicator}
                  </button>
                ))}
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Axis Inset Position', 'zh-CN': '坐标轴小窗位置 (axisView)' })}
              </span>
              <div className="mcv-chip-row">
                {AXIS_POSITIONS.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    className={`mcv-chip ${axisView === pos ? 'is-active' : ''}`}
                    onClick={() => setAxisView(pos)}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Rendering Mode & Zoom', 'zh-CN': '实例化渲染与初始缩放' })}
              </span>
              <div className="mcv-chip-row">
                {(['instanced', 'individual'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`mcv-chip ${sphereMode === mode ? 'is-active' : ''}`}
                    onClick={() => setSphereMode(mode)}
                  >
                    sphereMode: {mode}
                  </button>
                ))}
              </div>
              <div className="mcv-range-row">
                <input
                  type="range"
                  min={0.5}
                  max={1.4}
                  step={0.05}
                  value={defaultZoom}
                  onChange={(event) => setDefaultZoom(Number(event.target.value))}
                />
                <span className="mcv-range-value">{defaultZoom.toFixed(2)}x</span>
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Clicked Object Inspector', 'zh-CN': '点击原子事件回调 (onObjectClicked)' })}
              </span>
              <p className="mcv-control-hint">
                {t({
                  en: 'Click any atom in the 3D viewport to inspect the returned Scene JSON payload.',
                  'zh-CN': '点击右侧 3D 画布中的任意原子，下方将实时显示返回的 Scene JSON 数据。',
                })}
              </p>
              <pre className="mcv-code-box">
                {clickedObjects
                  ? JSON.stringify(clickedObjects, null, 2)
                  : t({
                      en: '// Click an atom in the viewer...',
                      'zh-CN': '// 请在右侧画布中点击任意原子...',
                    })}
              </pre>
            </div>

            {lastExportEvent ? (
              <div className="mcv-status-banner">{lastExportEvent}</div>
            ) : null}
          </div>
        </aside>

        <section className={`mcv-story-card ${isDark ? 'mcv-theme-dark' : ''}`}>
          <div className="mcv-story-card-header">
            <h2 className="mcv-story-card-title">{activeStructure.label}</h2>
            <p className="mcv-story-card-subtitle">
              {t({
                en: 'Try dragging to rotate, scrolling to zoom, hovering atoms for tooltips, or clicking the toolbar buttons on the right.',
                'zh-CN': '支持鼠标拖拽旋转、滚轮缩放、悬停查看原子信息，以及右上角全屏、重置视角、截图和导出菜单。',
              })}
            </p>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <CrystalToolkitScene
                key={`${activeStructure.id}-${sphereMode}-${selectionMode}-${selectionIndicator}`}
                data={activeStructure.scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                settings={{
                  renderer: 'webgl',
                  background,
                  staticScene: true,
                  extractAxis: true,
                  secondaryObjectView: true,
                  sphereMode,
                  cylinderMode: sphereMode,
                  selectionMode,
                  selectionIndicator,
                  defaultZoom,
                }}
                toggleVisibility={toggleVisibility}
                inletSize={104}
                inletPadding={18}
                axisView={axisView}
                texts={texts}
                fileOptions={['CIF', 'POSCAR', 'Scene JSON']}
                setProps={(next) => {
                  if (next?.fileType) {
                    setLastExportEvent(
                      locale === 'zh-CN'
                        ? `宿主收到自定义导出请求：${next.fileType}`
                        : `Host received custom export request: ${next.fileType}`
                    )
                  }
                }}
                onObjectClicked={(payload) => setClickedObjects(payload)}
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

export const InteractivePlayground: Story = {
  args: {
    data: s2,
  },
  render: () => <InteractivePlaygroundView />,
}
