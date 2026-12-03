import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CameraContextProvider, CrystalToolkitScene } from '../index'
import { s2 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { demoFixtures } from '../demo/fixtureIndex'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import { StoryShell } from './viewerStoryShared'

const meta = {
  title: 'Features/Synchronized Multi-Viewer Camera',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

function CameraSyncDemo() {
  const { locale, t } = useStoryLocale()
  const texts = getSceneControlTexts(locale)
  const [syncEnabled, setSyncEnabled] = useState(true)

  const leftFixture = demoFixtures[0]
  const rightFixture = demoFixtures[2]

  const viewers = (
    <div className="mcv-story-grid-2">
      <section className="mcv-story-card">
        <div className="mcv-story-card-header">
          <h2 className="mcv-story-card-title">{leftFixture.formula}</h2>
          <p className="mcv-story-card-subtitle">
            {t({
              en: 'Viewer A · Drag or scroll here to drive synchronized camera state.',
              'zh-CN': '视图 A · 在此拖拽旋转或缩放，右侧视图将实时跟随。',
            })}
          </p>
        </div>
        <div className="mcv-story-card-body">
          <CrystalToolkitScene
            id="camera-sync-left"
            data={leftFixture.payload.scene}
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
        </div>
      </section>

      <section className="mcv-story-card">
        <div className="mcv-story-card-header">
          <h2 className="mcv-story-card-title">{rightFixture.formula}</h2>
          <p className="mcv-story-card-subtitle">
            {t({
              en: 'Viewer B · Shares orientation and zoom through CameraContextProvider.',
              'zh-CN': '视图 B · 通过 CameraContextProvider 与左侧共享相机姿态。',
            })}
          </p>
        </div>
        <div className="mcv-story-card-body">
          <CrystalToolkitScene
            id="camera-sync-right"
            data={rightFixture.payload.scene}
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
        </div>
      </section>
    </div>
  )

  return (
    <StoryShell
      badge={t({ en: 'CameraContextProvider', 'zh-CN': '多视图相机联动' })}
      title={t({ en: 'Synchronized Multi-Viewer Camera', 'zh-CN': '多视图同步相机对比' })}
      subtitle={t({
        en: 'Wrap multiple `CrystalToolkitScene` instances inside a shared `CameraContextProvider` for side-by-side structure comparison (e.g. before/after relaxation or polymorph pairs).',
        'zh-CN': '使用 `CameraContextProvider` 包裹多个 `CrystalToolkitScene`，即可在结构弛豫前后对比、同质多晶对照等场景中实现丝滑的视角同步。',
      })}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="mcv-status-banner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <span>
            {syncEnabled
              ? t({
                  en: 'Camera synchronization is ON: rotating or zooming either viewer updates both.',
                  'zh-CN': '相机同步已开启：拖动或缩放任意一侧晶体，另一侧将实时同步视角。',
                })
              : t({
                  en: 'Camera synchronization is OFF: each viewer uses its own independent camera.',
                  'zh-CN': '相机同步已关闭：左右两个查看器分别使用独立相机。',
                })}
          </span>
          <button
            type="button"
            className={`mcv-chip ${syncEnabled ? 'is-active' : ''}`}
            onClick={() => setSyncEnabled((prev) => !prev)}
          >
            {syncEnabled
              ? t({ en: 'Sync Enabled (Click to Disable)', 'zh-CN': '同步已开启（点击关闭）' })
              : t({ en: 'Sync Disabled (Click to Enable)', 'zh-CN': '同步已关闭（点击开启）' })}
          </button>
        </div>

        {syncEnabled ? (
          <CameraContextProvider key="synced">{viewers}</CameraContextProvider>
        ) : (
          <div key="independent">{viewers}</div>
        )}
      </div>
    </StoryShell>
  )
}

export const SynchronizedCameraComparison: Story = {
  args: {
    data: s2,
  },
  render: () => <CameraSyncDemo />,
}
