import React from 'react';
import { addons, types, useGlobals } from 'storybook/manager-api';
import { Button, PopoverProvider } from 'storybook/internal/components';
import { create } from 'storybook/theming/create';

interface StorybookBuildInfo {
  packageName: string;
  packageVersion: string;
  latestTag: string;
  commitSha: string;
  commitsAhead: number;
  isDirty: boolean;
  isExactRelease: boolean;
  isAheadOfLatest: boolean;
  repoUrl: string;
}

const FALLBACK_BUILD_INFO: StorybookBuildInfo = {
  packageName: '@zetamat-ai/matsci-crystal-viewer-kit',
  packageVersion: '0.4.1',
  latestTag: 'v0.4.1',
  commitSha: '',
  commitsAhead: 0,
  isDirty: false,
  isExactRelease: false,
  isAheadOfLatest: false,
  repoUrl: 'https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit',
};

function parseBuildInfo(): StorybookBuildInfo {
  try {
    const raw = process.env.STORYBOOK_BUILD_INFO;
    if (!raw) {
      return FALLBACK_BUILD_INFO;
    }
    return { ...FALLBACK_BUILD_INFO, ...(JSON.parse(raw) as Partial<StorybookBuildInfo>) };
  } catch {
    return FALLBACK_BUILD_INFO;
  }
}

const BUILD_INFO = parseBuildInfo();

function VersionToolbarTool() {
  const [globals] = useGlobals();
  const isZh = globals?.locale === 'zh-CN';

  const statusColor = BUILD_INFO.isAheadOfLatest ? '#d97706' : '#16a34a';
  const statusBg = BUILD_INFO.isAheadOfLatest ? '#fef3c7' : '#dcfce7';
  const statusTextColor = BUILD_INFO.isAheadOfLatest ? '#92400e' : '#166534';

  const commitUrl = BUILD_INFO.commitSha
    ? `${BUILD_INFO.repoUrl}/commit/${BUILD_INFO.commitSha}`
    : BUILD_INFO.repoUrl;
  const releaseUrl = `${BUILD_INFO.repoUrl}/releases/tag/${BUILD_INFO.latestTag}`;

  const summaryText = BUILD_INFO.isExactRelease
    ? isZh
      ? `当前 Storybook 展示代码与已发布的 npm 正式版本 ${BUILD_INFO.latestTag} 完全一致。`
      : `This Storybook build matches the published npm release ${BUILD_INFO.latestTag}.`
    : BUILD_INFO.isAheadOfLatest
      ? isZh
        ? `当前 Storybook 由最新源码构建，领先最近已发布版本 ${BUILD_INFO.latestTag}${BUILD_INFO.commitsAhead > 0 ? ` 共 ${BUILD_INFO.commitsAhead} 个提交` : ''}${BUILD_INFO.isDirty ? '（含本地未提交修改）' : ''}，可能包含尚未发布到 npm 的新功能或优化。`
        : `This Storybook is built from newer source code ahead of the latest release ${BUILD_INFO.latestTag}${BUILD_INFO.commitsAhead > 0 ? ` by ${BUILD_INFO.commitsAhead} commit${BUILD_INFO.commitsAhead === 1 ? '' : 's'}` : ''}${BUILD_INFO.isDirty ? ' (with local changes)' : ''}. It may include unreleased updates.`
      : isZh
        ? `当前包版本为 v${BUILD_INFO.packageVersion}。`
        : `Current package version is v${BUILD_INFO.packageVersion}.`;

  const statusBadgeLabel = BUILD_INFO.isExactRelease
    ? isZh
      ? '正式版'
      : 'Release'
    : BUILD_INFO.isAheadOfLatest
      ? isZh
        ? '领先 latest'
        : 'Ahead of latest'
      : `v${BUILD_INFO.packageVersion}`;

  const triggerLabel = isZh ? '版本' : 'Version';

  return (
    <PopoverProvider
      ariaLabel={isZh ? '版本详情' : 'Version details'}
      placement="bottom-start"
      padding={0}
      popover={
        <div
          style={{
            width: 340,
            padding: 16,
            background: '#ffffff',
            borderRadius: 8,
            fontFamily: "Inter, 'Helvetica Neue', Arial, sans-serif",
            color: '#0f172a',
            fontSize: 13,
            lineHeight: 1.55,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginBottom: 10,
            }}
          >
            <strong style={{ fontSize: 14, fontWeight: 600 }}>
              {isZh ? '版本说明' : 'Version Details'}
            </strong>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '2px 8px',
                borderRadius: 999,
                background: statusBg,
                color: statusTextColor,
                fontSize: 11.5,
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 999,
                  background: statusColor,
                }}
              />
              {statusBadgeLabel}
            </span>
          </div>

          <p style={{ margin: '0 0 12px', color: '#475569', fontSize: 12.5 }}>{summaryText}</p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              gap: '6px 12px',
              padding: '10px 12px',
              borderRadius: 6,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: 12,
              marginBottom: 12,
            }}
          >
            <span style={{ color: '#64748b' }}>{isZh ? '包版本' : 'Package'}</span>
            <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#0f172a' }}>
              v{BUILD_INFO.packageVersion}
            </code>

            <span style={{ color: '#64748b' }}>{isZh ? '最新发布' : 'Latest tag'}</span>
            <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#0f172a' }}>
              {BUILD_INFO.latestTag}
            </code>

            {BUILD_INFO.commitSha ? (
              <>
                <span style={{ color: '#64748b' }}>{isZh ? '当前提交' : 'Commit'}</span>
                <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#0f172a' }}>
                  {BUILD_INFO.commitSha}
                  {BUILD_INFO.commitsAhead > 0 ? ` (+${BUILD_INFO.commitsAhead})` : ''}
                </code>
              </>
            ) : null}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <a
              href={commitUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
                color: '#1d4ed8',
                fontSize: 12,
                fontWeight: 500,
                textDecoration: 'none',
              }}
            >
              <span>{isZh ? '查看当前代码提交 (GitHub)' : 'View current commit on GitHub'}</span>
              <span>↗</span>
            </a>
            <a
              href={releaseUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
                color: '#334155',
                fontSize: 12,
                fontWeight: 500,
                textDecoration: 'none',
              }}
            >
              <span>
                {isZh
                  ? `查看最新发布版本 (${BUILD_INFO.latestTag})`
                  : `View latest release (${BUILD_INFO.latestTag})`}
              </span>
              <span>↗</span>
            </a>
            <a
              href={BUILD_INFO.repoUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
                color: '#334155',
                fontSize: 12,
                fontWeight: 500,
                textDecoration: 'none',
              }}
            >
              <span>{isZh ? '打开 GitHub 仓库' : 'Open GitHub repository'}</span>
              <span>↗</span>
            </a>
          </div>
        </div>
      }
    >
      <Button
        ariaLabel={isZh ? '查看版本说明' : 'View version details'}
        variant="ghost"
        size="small"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 999,
              background: statusColor,
              flexShrink: 0,
            }}
          />
          <span>{triggerLabel}</span>
          <span style={{ opacity: 0.72, fontWeight: 400 }}>
            {BUILD_INFO.isAheadOfLatest
              ? isZh
                ? `领先 ${BUILD_INFO.latestTag}`
                : `ahead of ${BUILD_INFO.latestTag}`
              : BUILD_INFO.latestTag}
          </span>
        </span>
      </Button>
    </PopoverProvider>
  );
}

function GitHubToolbarLink() {
  return (
    <a
      href={BUILD_INFO.repoUrl}
      target="_blank"
      rel="noreferrer"
      title="GitHub Repository"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '4px 8px',
        borderRadius: 4,
        color: 'inherit',
        fontSize: 12,
        fontWeight: 600,
        textDecoration: 'none',
        opacity: 0.85,
      }}
    >
      <span>GitHub</span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}

addons.register('matsci-version-toolbar', () => {
  addons.add('matsci-version-toolbar/version', {
    title: 'Version',
    type: types.TOOL,
    match: ({ viewMode }) => viewMode === 'story' || viewMode === 'docs',
    render: () => <VersionToolbarTool />,
  });

  addons.add('matsci-version-toolbar/github', {
    title: 'GitHub',
    type: types.TOOL,
    match: ({ viewMode }) => viewMode === 'story' || viewMode === 'docs',
    render: () => <GitHubToolbarLink />,
  });
});

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'MatSci Crystal Viewer',
    brandImage: './brand.svg',
    brandUrl: BUILD_INFO.repoUrl,
    brandTarget: '_blank',
  }),
});
