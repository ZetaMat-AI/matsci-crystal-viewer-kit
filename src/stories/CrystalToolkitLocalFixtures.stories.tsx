import type { Meta, StoryObj } from '@storybook/react-vite'
import { CrystalToolkitScene } from '../index'
import { s2, s4 } from '../components/crystal-toolkit/fixtures/simple-scene'
import { surfaceJson } from '../components/crystal-toolkit/fixtures/surface-scene'
import { useStoryLocale } from './storyI18n'
import { StoryShell, ViewerCard } from './viewerStoryShared'

const meta = {
  title: 'Gallery/Primitives & Surfaces',
  component: CrystalToolkitScene,
  parameters: {
    controls: { disable: true },
  },
} satisfies Meta<typeof CrystalToolkitScene>

export default meta

type Story = StoryObj<typeof meta>

function PrimitivesGallery() {
  const { t } = useStoryLocale()

  return (
    <StoryShell
      badge={t({ en: 'Scene JSON Primitives', 'zh-CN': 'Scene JSON 图元能力' })}
      title={t({ en: 'Primitives & Surfaces', 'zh-CN': '基础图元与等值面' })}
      subtitle={t({
        en: 'Built-in fixtures demonstrating atoms, bonds, polyhedra, vectors, and 3D Fermi / charge-density surface meshes.',
        'zh-CN': '展示原子球体、化学键、多面体、矢量箭头以及 3D 费米面 / 电荷密度等值面网格等基础渲染能力。',
      })}
    >
      <div className="mcv-story-grid-2">
        <ViewerCard
          title={t({ en: 'Simple Crystal Scene (S2)', 'zh-CN': '基础晶体场景 (S2)' })}
          subtitle={t({
            en: 'Atoms, unit cell edges, and clickable sphere tooltips.',
            'zh-CN': '包含原子球体、晶胞边框与可点击提示信息。',
          })}
          scene={s2 as Record<string, unknown>}
        />
        <ViewerCard
          title={t({ en: 'Polyhedra & Geometry (S4)', 'zh-CN': '多面体与复合几何 (S4)' })}
          subtitle={t({
            en: 'Composite geometry objects with convex hulls and cylinders.',
            'zh-CN': '展示凸包多面体、键圆柱等复合几何体渲染。',
          })}
          scene={s4 as Record<string, unknown>}
        />
        <ViewerCard
          title={t({ en: 'Fermi Surface Mesh (iFermi)', 'zh-CN': '费米面三维网格 (iFermi)' })}
          subtitle={t({
            en: 'Smooth triangle surface mesh with Brillouin zone wireframe.',
            'zh-CN': '平滑三维曲面网格与布里渊区线框联合展示。',
          })}
          scene={surfaceJson as Record<string, unknown>}
        />
      </div>
    </StoryShell>
  )
}

export const PrimitivesAndSurfaces: Story = {
  args: {
    data: s2,
  },
  render: () => <PrimitivesGallery />,
}
