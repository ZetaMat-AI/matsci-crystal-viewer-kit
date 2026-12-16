import { useMemo, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CameraContextProvider,
  CrystalToolkitScene,
  type SceneMeasurementAction,
  type SceneMeasurementMode,
  type SceneMeasurementProp,
  type SceneMeasurementSnapshot,
} from '../index'
import { s2 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { demoFixtures } from '../demo/fixtureIndex'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import { StoryShell } from './viewerStoryShared'

const meta = {
  title: 'Features/Bond Length & Angle Measurement',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

const MODE_OPTIONS: Array<{
  mode: SceneMeasurementMode
  en: string
  'zh-CN': string
  hintEn: string
  hintZh: string
}> = [
  {
    mode: 'distance',
    en: 'Distance (2 atoms)',
    'zh-CN': '键长（点 2 个原子）',
    hintEn: 'Click any 2 atoms to measure their bond length in Å.',
    hintZh: '点击任意 2 个原子测量键长（Å）。',
  },
  {
    mode: 'angle',
    en: 'Angle (3 atoms)',
    'zh-CN': '键角（点 3 个原子）',
    hintEn: 'Click 3 atoms A → B → C to measure bond angle ∠ABC (°).',
    hintZh: '依次点击 3 个原子 A → B → C 测量以 B 为顶点的键角 ∠ABC（°）。',
  },
  {
    mode: 'dihedral',
    en: 'Dihedral (4 atoms)',
    'zh-CN': '二面角（点 4 个原子）',
    hintEn: 'Click 4 atoms A → B → C → D to measure torsion angle (°).',
    hintZh: '依次点击 4 个原子 A → B → C → D 测量扭转二面角（°）。',
  },
]

function ControlledMeasurementDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const fixtures = demoFixtures.slice(0, 4)

  const [fixtureId, setFixtureId] = useState(fixtures[0].id)
  const [enabled, setEnabled] = useState(true)
  const [mode, setMode] = useState<SceneMeasurementMode>('angle')
  const [keepMultiple, setKeepMultiple] = useState(false)
  const [dimUnselected, setDimUnselected] = useState(true)
  const [dimOpacity, setDimOpacity] = useState(0.22)
  const [showLabels, setShowLabels] = useState(true)
  const [showHudPanel, setShowHudPanel] = useState(true)
  const [distancePrecision, setDistancePrecision] = useState(2)
  const [anglePrecision, setAnglePrecision] = useState(1)
  const [measurementAction, setMeasurementAction] = useState<SceneMeasurementAction | undefined>(
    undefined
  )
  const [snapshot, setSnapshot] = useState<SceneMeasurementSnapshot>({
    enabled: true,
    mode: 'distance',
    draftAtoms: [],
    measurements: [],
  })

  const currentFixture = useMemo(
    () => fixtures.find((item) => item.id === fixtureId) ?? fixtures[0],
    [fixtureId, fixtures]
  )

  const measurementConfig: SceneMeasurementProp = useMemo(
    () => ({
      enabled,
      mode,
      keepMultiple,
      dimUnselected: dimUnselected ? dimOpacity : false,
      style: {
        distancePrecision,
        anglePrecision,
        showLabels,
      },
    }),
    [enabled, mode, keepMultiple, dimUnselected, dimOpacity, distancePrecision, anglePrecision, showLabels]
  )

  const activeModeMeta = MODE_OPTIONS.find((item) => item.mode === mode) ?? MODE_OPTIONS[0]

  return (
    <StoryShell
      badge={t({ en: 'Built-in 3D Geometry Measurement', 'zh-CN': '内置 3D 键长与键角测量' })}
      title={t({
        en: 'Bond Length, Bond Angle & Dihedral Measurement',
        'zh-CN': '键长、键角与二面角测量（measurement）',
      })}
      subtitle={t({
        en: 'Click atom spheres directly in the 3D scene to measure exact distances (Å), bond angles (°), and dihedral torsions without rebuilding the crystal geometry.',
        'zh-CN':
          '直接在 3D 画布中点选原子球体，零场景重建实时测量精确键长（Å）、键角（°）与二面角（°），自动命中周期性镜像原子的真实 3D 坐标。',
      })}
    >
      <div className="mcv-showcase-split">
        <aside className="mcv-story-card">
          <div className="mcv-control-panel">
            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Crystal Structure', 'zh-CN': '晶体结构样本' })}
              </span>
              <div className="mcv-chip-row">
                {fixtures.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mcv-chip ${fixtureId === item.id ? 'is-active' : ''}`}
                    onClick={() => setFixtureId(item.id)}
                  >
                    {item.formula}
                  </button>
                ))}
              </div>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Measurement Mode', 'zh-CN': '测量模式' })}
              </span>
              <div className="mcv-chip-row">
                {MODE_OPTIONS.map((option) => (
                  <button
                    key={option.mode}
                    type="button"
                    className={`mcv-chip ${enabled && mode === option.mode ? 'is-active' : ''}`}
                    onClick={() => {
                      setEnabled(true)
                      setMode(option.mode)
                    }}
                  >
                    {t({ en: option.en, 'zh-CN': option['zh-CN'] })}
                  </button>
                ))}
              </div>
              <p className="mcv-story-card-subtitle" style={{ margin: '4px 0 0' }}>
                {t({ en: activeModeMeta.hintEn, 'zh-CN': activeModeMeta.hintZh })}
              </p>
            </div>

            <div className="mcv-control-group">
              <span className="mcv-control-label">
                {t({ en: 'Options & Precision', 'zh-CN': '选项与数值精度' })}
              </span>
              <label className="mcv-checkbox-item">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(event) => setEnabled(event.target.checked)}
                />
                <span>{t({ en: 'Enable measurement mode', 'zh-CN': '开启测量模式' })}</span>
              </label>
              <label className="mcv-checkbox-item">
                <input
                  type="checkbox"
                  checked={keepMultiple}
                  onChange={(event) => {
                    const next = event.target.checked
                    setKeepMultiple(next)
                    if (next) {
                      setDimUnselected(false)
                    }
                  }}
                />
                <span>
                  {t({
                    en: 'Keep multiple measurements (keepMultiple)',
                    'zh-CN': '同时保留多组测量标注（keepMultiple）',
                  })}
                </span>
              </label>
              <label className="mcv-checkbox-item">
                <input
                  type="checkbox"
                  checked={dimUnselected}
                  onChange={(event) => setDimUnselected(event.target.checked)}
                />
                <span>
                  {t({
                    en: 'Focus & dim unselected crystal / hide polyhedra (dimUnselected)',
                    'zh-CN': '测量完成后聚焦虚化其余结构并隐藏多面体（dimUnselected）',
                  })}
                </span>
              </label>
              {dimUnselected && (
                <div className="mcv-range-row">
                  <span style={{ fontSize: 12, minWidth: 88 }}>
                    {t({ en: 'Dim opacity', 'zh-CN': '背景不透明度' })}
                  </span>
                  <input
                    type="range"
                    min={0.08}
                    max={0.5}
                    step={0.02}
                    value={dimOpacity}
                    onChange={(event) => setDimOpacity(Number(event.target.value))}
                  />
                  <span className="mcv-range-value">{Math.round(dimOpacity * 100)}%</span>
                </div>
              )}
              <label className="mcv-checkbox-item">
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(event) => setShowLabels(event.target.checked)}
                />
                <span>
                  {t({
                    en: 'Show floating 3D labels (showLabels)',
                    'zh-CN': '显示 3D 画布浮动标签（showLabels）',
                  })}
                </span>
              </label>
              <label className="mcv-checkbox-item">
                <input
                  type="checkbox"
                  checked={showHudPanel}
                  onChange={(event) => setShowHudPanel(event.target.checked)}
                />
                <span>
                  {t({
                    en: 'Show built-in canvas HUD (showMeasurementPanel)',
                    'zh-CN': '显示画布左上角内置浮层（showMeasurementPanel）',
                  })}
                </span>
              </label>
              <div className="mcv-range-row">
                <span style={{ fontSize: 12, minWidth: 88 }}>
                  {t({ en: 'Distance (Å)', 'zh-CN': '键长小数位' })}
                </span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={distancePrecision}
                  onChange={(event) => setDistancePrecision(Number(event.target.value))}
                />
                <span className="mcv-range-value">{distancePrecision}</span>
              </div>
              <div className="mcv-range-row">
                <span style={{ fontSize: 12, minWidth: 88 }}>
                  {t({ en: 'Angle (°)', 'zh-CN': '角度小数位' })}
                </span>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={anglePrecision}
                  onChange={(event) => setAnglePrecision(Number(event.target.value))}
                />
                <span className="mcv-range-value">{anglePrecision}</span>
              </div>
            </div>

            <div className="mcv-control-group">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span className="mcv-control-label">
                  {t({
                    en: `Recorded Measurements (${snapshot.measurements.length})`,
                    'zh-CN': `测量记录（${snapshot.measurements.length}）`,
                  })}
                </span>
                {(snapshot.measurements.length > 0 || snapshot.draftAtoms.length > 0) && (
                  <button
                    type="button"
                    className="mcv-chip"
                    onClick={() =>
                      setMeasurementAction({ type: 'clear', timestamp: Date.now() })
                    }
                  >
                    {t({ en: 'Clear All', 'zh-CN': '清空全部' })}
                  </button>
                )}
              </div>

              {snapshot.draftAtoms.length > 0 && (
                <div
                  style={{
                    fontSize: 12,
                    color: '#0284c7',
                    padding: '6px 8px',
                    borderRadius: 8,
                    background: 'rgba(2, 132, 199, 0.08)',
                  }}
                >
                  {t({ en: 'Picking:', 'zh-CN': '已选点：' })}{' '}
                  {snapshot.draftAtoms.map((atom) => atom.label).join(' → ')}
                </div>
              )}

              {snapshot.measurements.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b', padding: '6px 0' }}>
                  {t({
                    en: 'Click atoms in the 3D crystal on the right to record bond lengths and angles.',
                    'zh-CN': '在右侧 3D 晶体中点击原子球即可实时测量并记录结果。',
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {snapshot.measurements.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {item.formattedValue}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: '#64748b',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.atoms.map((atom) => atom.label).join(' – ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mcv-chip"
                        onClick={() =>
                          setMeasurementAction({
                            type: 'remove',
                            id: item.id,
                            timestamp: Date.now(),
                          })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>

        <section className="mcv-story-card">
          <div className="mcv-story-card-header">
            <h2 className="mcv-story-card-title">{currentFixture.formula}</h2>
            <p className="mcv-story-card-subtitle">
              {t({
                en: 'Drag to orbit freely (drags never trigger accidental picks). Click empty space to cancel an unfinished pick.',
                'zh-CN':
                  '可自由拖拽旋转（拖拽不会误触发选点），点击画布空白处可取消未完成的点选。',
              })}
            </p>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <CrystalToolkitScene
                data={currentFixture.payload.scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                measurement={measurementConfig}
                measurementAction={measurementAction}
                onMeasurementChange={setSnapshot}
                showMeasurementPanel={showHudPanel}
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

function BuiltInToolbarMeasurementDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const fixture = demoFixtures[0]

  return (
    <StoryShell
      badge={t({ en: 'Zero-Boilerplate Usage', 'zh-CN': '开箱即用工具栏模式' })}
      title={t({
        en: 'Built-in Toolbar Measurement Toggle',
        'zh-CN': '内置工具栏尺子开关（showMeasurementButton）',
      })}
      subtitle={t({
        en: 'Pass a single prop `showMeasurementButton` to enable the built-in ruler button, floating mode bar (Distance / Angle / Dihedral), and measurement readout.',
        'zh-CN':
          '只需传入 `showMeasurementButton`，即可在右上角工具栏启用尺子测量开关与内置悬浮测量栏（键长 / 键角 / 二面角），开始新测量会自动替换上一组标注。',
      })}
    >
      <section className="mcv-story-card">
        <div className="mcv-story-card-header">
          <h2 className="mcv-story-card-title">{fixture.formula}</h2>
          <p className="mcv-story-card-subtitle">
            {t({
              en: 'Click the ruler icon in the top-right toolbar to toggle measurement mode on or off.',
              'zh-CN': '点击右上角工具栏中的尺子图标开启/关闭测量模式，再点选原子测键长或键角。',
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
              showControls
              showExpandButton
              showMeasurementButton
              showImageButton
              showExportButton
              showPositionButton
            />
          </CameraContextProvider>
        </div>
      </section>
    </StoryShell>
  )
}

export const InteractiveMeasurement: Story = {
  args: {
    data: s2,
  },
  render: () => <ControlledMeasurementDemo />,
}

export const BuiltInToolbarMode: Story = {
  args: {
    data: s2,
  },
  render: () => <BuiltInToolbarMeasurementDemo />,
}
