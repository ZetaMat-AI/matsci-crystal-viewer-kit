import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CameraContextProvider,
  CrystalToolkitAnimationScene,
  PhononAnimationScene,
} from '../index'
import { phonon_scene } from '../components/crystal-toolkit/fixtures/phonon-animation-scene'
import { phonon_position_scene } from '../components/crystal-toolkit/fixtures/phonon-animation-position-scene'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import { StoryShell } from './viewerStoryShared'

const meta = {
  title: 'Features/Animations & Phonons',
  component: CrystalToolkitAnimationScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitAnimationScene>

export default meta

type Story = StoryObj<typeof meta>

function AnimationsDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const [animMode, setAnimMode] = useState<'play' | 'slider'>('play')
  const [phononMode, setPhononMode] = useState<'play' | 'slider'>('play')

  return (
    <StoryShell
      badge={t({
        en: 'CrystalToolkitAnimationScene & PhononAnimationScene',
        'zh-CN': '通用动画与声子振动场景',
      })}
      title={t({ en: 'Animations & Phonon Vibrations', 'zh-CN': '结构轨迹动画与声子振动' })}
      subtitle={t({
        en: 'Dedicated animation runtimes supporting continuous playback and interactive timeline scrubbing for molecular trajectories and lattice phonon modes.',
        'zh-CN': '内置动画与声子振动运行时，支持连续循环播放与滑杆逐帧定位，适用于分子动力学轨迹与晶格声子模态可视化。',
      })}
    >
      <div className="mcv-story-grid-2">
        <section className="mcv-story-card">
          <div className="mcv-story-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h2 className="mcv-story-card-title">
                {t({ en: 'Displacement Animation (Si)', 'zh-CN': '位移轨迹动画（Si）' })}
              </h2>
              <p className="mcv-story-card-subtitle">
                {t({
                  en: 'Powered by `CrystalToolkitAnimationScene` with displacement keyframes.',
                  'zh-CN': '基于 `CrystalToolkitAnimationScene` 驱动的位移关键帧动画。',
                })}
              </p>
            </div>
            <div className="mcv-chip-row">
              {(['play', 'slider'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`mcv-chip ${animMode === mode ? 'is-active' : ''}`}
                  onClick={() => setAnimMode(mode)}
                >
                  {mode === 'play'
                    ? t({ en: 'Play Loop', 'zh-CN': '自动播放' })
                    : t({ en: 'Timeline Slider', 'zh-CN': '时间滑杆' })}
                </button>
              ))}
            </div>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <CrystalToolkitAnimationScene
                data={phonon_scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                animation={animMode}
                settings={{
                  renderer: 'webgl',
                  background: '#ffffff',
                  staticScene: false,
                  extractAxis: true,
                  secondaryObjectView: true,
                  defaultZoom: 0.85,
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

        <section className="mcv-story-card">
          <div className="mcv-story-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h2 className="mcv-story-card-title">
                {t({ en: 'Position Trajectory (Mg)', 'zh-CN': '声子与位置轨迹（Mg）' })}
              </h2>
              <p className="mcv-story-card-subtitle">
                {t({
                  en: 'Powered by `PhononAnimationScene` with per-frame atomic coordinates.',
                  'zh-CN': '基于 `PhononAnimationScene` 展示逐帧原子坐标演化。',
                })}
              </p>
            </div>
            <div className="mcv-chip-row">
              {(['play', 'slider'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`mcv-chip ${phononMode === mode ? 'is-active' : ''}`}
                  onClick={() => setPhononMode(mode)}
                >
                  {mode === 'play'
                    ? t({ en: 'Play Loop', 'zh-CN': '自动播放' })
                    : t({ en: 'Timeline Slider', 'zh-CN': '时间滑杆' })}
                </button>
              ))}
            </div>
          </div>
          <div className="mcv-story-card-body">
            <CameraContextProvider>
              <PhononAnimationScene
                data={phonon_position_scene}
                sceneSize="100%"
                className="mcv-story-viewer"
                animation={phononMode}
                settings={{
                  renderer: 'webgl',
                  background: '#ffffff',
                  staticScene: false,
                  extractAxis: true,
                  secondaryObjectView: true,
                  defaultZoom: 0.85,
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

export const AnimationsAndPhonons: Story = {
  args: {
    data: phonon_scene,
  },
  render: () => <AnimationsDemo />,
}
