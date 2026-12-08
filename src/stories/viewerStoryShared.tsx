import React from 'react'
import { CameraContextProvider, CrystalToolkitScene } from '../index'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import './viewer-story.css'

function renderInlineCode(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g)
  if (parts.length === 1) {
    return text
  }

  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={index} className="mcv-inline-code">
          {part.slice(1, -1)}
        </code>
      )
    }
    return <React.Fragment key={index}>{part}</React.Fragment>
  })
}

export function StoryShell({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string
  subtitle: string
  badge?: string
  children: React.ReactNode
}) {
  return (
    <div className="mcv-story-page">
      <div className="mcv-story-shell">
        <header className="mcv-story-hero">
          {badge ? <div className="mcv-story-eyebrow">{badge}</div> : null}
          <h1 className="mcv-story-title">{title}</h1>
          <p className="mcv-story-subtitle">{renderInlineCode(subtitle)}</p>
        </header>
        <div className="mcv-story-surface">{children}</div>
      </div>
    </div>
  )
}

export function ViewerCard({
  title,
  subtitle,
  scene,
}: {
  title: string
  subtitle?: string
  scene: Record<string, unknown> | null | undefined
}) {
  const { locale } = useStoryLocale()
  const texts = getSceneControlTexts(locale)

  return (
    <section className="mcv-story-card">
      <div className="mcv-story-card-header">
        <h2 className="mcv-story-card-title">{title}</h2>
        {subtitle ? <p className="mcv-story-card-subtitle">{subtitle}</p> : null}
      </div>
      <div className="mcv-story-card-body">
        {scene ? (
          <CameraContextProvider>
            <CrystalToolkitScene
              data={scene}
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
              showImageButton
              showExportButton
              showPositionButton
            />
          </CameraContextProvider>
        ) : (
          <div className="mcv-story-empty">
            <div className="mcv-story-empty-title">
              {locale === 'zh-CN' ? '示例数据不可用' : 'Fixture unavailable'}
            </div>
            <p className="mcv-story-empty-copy">
              {locale === 'zh-CN'
                ? '请在 src/demo/fixtures 中提供有效的 Scene JSON 数据。'
                : 'Replace the checked-in JSON file in src/demo/fixtures with a real scene payload.'}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
