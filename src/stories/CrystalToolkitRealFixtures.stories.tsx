import type { Meta, StoryObj } from '@storybook/react-vite'
import { CrystalToolkitScene } from '../index'
import { s2 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { demoFixtures } from '../demo/fixtureIndex'
import { useStoryLocale } from './storyI18n'
import { StoryShell, ViewerCard } from './viewerStoryShared'

const meta = {
  title: 'Gallery/Real Crystal Structures',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

function RealStructuresGallery() {
  const { t } = useStoryLocale()

  return (
    <StoryShell
      badge={t({ en: '6 Offline Crystal Fixtures', 'zh-CN': '6 组离线真实晶体结构' })}
      title={t({ en: 'Real Crystal Structures', 'zh-CN': '真实晶体结构画廊' })}
      subtitle={t({
        en: 'Representative inorganic crystal structures rendered directly from offline Scene JSON payloads. Drag to rotate, scroll to zoom, click atoms to inspect, or export PNG/GLTF/GLB.',
        'zh-CN': '基于离线 Scene JSON 渲染的代表性无机晶体结构。支持拖拽旋转、滚轮缩放、点击原子查看、全屏展示以及 PNG / GLTF / GLB 导出。',
      })}
    >
      <div className="mcv-story-grid-2">
        {demoFixtures.map((item) => (
          <ViewerCard
            key={item.id}
            title={item.formula}
            subtitle={t({
              en: `Fixture ID: ${item.id}`,
              'zh-CN': `结构样例 ID：${item.id}`,
            })}
            scene={item.payload.scene ?? null}
          />
        ))}
      </div>
    </StoryShell>
  )
}

export const RealStructureFixtures: Story = {
  args: {
    data: s2,
  },
  render: () => <RealStructuresGallery />,
}
