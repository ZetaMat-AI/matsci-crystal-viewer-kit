import type React from 'react'
import { CameraContextProvider, CrystalToolkitScene } from '../index'
import { getSceneControlTexts, useStoryLocale } from './storyI18n'
import './viewer-story.css'

interface StorybookBuildInfo {
  packageVersion: string
  latestTag: string
  commitSha: string
  commitsAhead: number
  isDirty: boolean
  isExactRelease: boolean
  isAheadOfLatest: boolean
  repoUrl: string
}

declare const __STORYBOOK_BUILD_INFO__: StorybookBuildInfo | undefined

const DEFAULT_REPO_URL = 'https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit'

function getBuildVersionDisplay(locale: 'en' | 'zh-CN') {
  const info: StorybookBuildInfo =
    typeof __STORYBOOK_BUILD_INFO__ !== 'undefined'
      ? __STORYBOOK_BUILD_INFO__
      : {
          packageVersion: '0.4.1',
          latestTag: 'v0.4.1',
          commitSha: '',
          commitsAhead: 0,
          isDirty: false,
          isExactRelease: true,
          isAheadOfLatest: false,
          repoUrl: DEFAULT_REPO_URL,
        }

  const repoUrl = info.repoUrl || DEFAULT_REPO_URL

  if (info.isAheadOfLatest) {
    const aheadSuffix =
      info.commitsAhead > 0
        ? `+${info.commitsAhead}${info.commitSha ? ` · ${info.commitSha}` : ''}`
        : locale === 'zh-CN'
          ? '本地开发'
          : 'dev'
    const label =
      locale === 'zh-CN'
        ? `领先 ${info.latestTag}（${aheadSuffix}）`
        : `Ahead of ${info.latestTag} (${aheadSuffix})`
    const href =
      info.commitsAhead > 0 && info.commitSha
        ? `${repoUrl}/compare/${info.latestTag}...${info.commitSha}`
        : `${repoUrl}/tree/main`
    const title =
      locale === 'zh-CN'
        ? `当前预览代码领先于已发布的 latest 版本 ${info.latestTag}`
        : `Preview build is ahead of latest published release ${info.latestTag}`
    return { label, href, title, isAhead: true, repoUrl }
  }

  const versionTag = info.latestTag || `v${info.packageVersion}`
  const label = locale === 'zh-CN' ? `${versionTag}（最新版）` : `${versionTag} (latest)`
  const href = `${repoUrl}/releases/tag/${versionTag}`
  const title =
    locale === 'zh-CN'
      ? `当前预览代码对应正式发布版本 ${versionTag}`
      : `Preview build matches published release ${versionTag}`
  return { label, href, title, isAhead: false, repoUrl }
}

function GitHubIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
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
  const { locale, setLocale } = useStoryLocale()
  const versionInfo = getBuildVersionDisplay(locale)

  return (
    <div className="mcv-story-page">
      <div className="mcv-story-shell">
        <header className="mcv-story-hero">
          <div className="mcv-story-hero-row">
            <div className="mcv-story-hero-copy">
              {badge ? <span className="mcv-story-badge">{badge}</span> : null}
              <h1 className="mcv-story-title">{title}</h1>
              <p className="mcv-story-subtitle">{subtitle}</p>
            </div>
            <div className="mcv-story-hero-actions">
              <a
                className={
                  versionInfo.isAhead
                    ? 'mcv-story-version-link is-ahead'
                    : 'mcv-story-version-link'
                }
                href={versionInfo.href}
                target="_blank"
                rel="noreferrer"
                title={versionInfo.title}
              >
                <span className="mcv-story-version-dot" aria-hidden="true" />
                <span>{versionInfo.label}</span>
              </a>
              <div className="mcv-lang-switch" role="group" aria-label="Language">
                <button
                  type="button"
                  className={locale === 'en' ? 'is-active' : undefined}
                  onClick={() => setLocale('en')}
                >
                  EN
                </button>
                <button
                  type="button"
                  className={locale === 'zh-CN' ? 'is-active' : undefined}
                  onClick={() => setLocale('zh-CN')}
                >
                  中文
                </button>
              </div>
              <a
                className="mcv-story-repo-link"
                href={versionInfo.repoUrl}
                target="_blank"
                rel="noreferrer"
              >
                <GitHubIcon />
                <span>GitHub ↗</span>
              </a>
            </div>
          </div>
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
