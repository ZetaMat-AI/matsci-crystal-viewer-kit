import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';

const REPO_URL = 'https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const excludeBenchmarks = process.env.STORYBOOK_EXCLUDE_BENCHMARKS === '1';

function runGit(args: string[]): string {
  try {
    return execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function resolveStorybookBuildInfo() {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
    name?: string;
    version?: string;
  };
  const packageName = pkg.name?.trim() || '@zetamat-ai/matsci-crystal-viewer-kit';
  const packageVersion = pkg.version?.trim() || '0.0.0';
  const latestTag = runGit(['describe', '--tags', '--abbrev=0', '--match', 'v*']);
  const commitSha = runGit(['rev-parse', '--short', 'HEAD']);
  const aheadRaw = latestTag ? runGit(['rev-list', '--count', `${latestTag}..HEAD`]) : '';
  const commitsAhead = /^\d+$/.test(aheadRaw) ? Number(aheadRaw) : 0;
  const isDirty = Boolean(runGit(['status', '--porcelain']));

  const expectedTag = `v${packageVersion}`;
  const isExactRelease = Boolean(latestTag && latestTag === expectedTag && commitsAhead === 0 && !isDirty);
  const isAheadOfLatest = Boolean(
    latestTag && (commitsAhead > 0 || isDirty || latestTag !== expectedTag)
  );

  return {
    packageName,
    packageVersion,
    latestTag: latestTag || expectedTag,
    commitSha,
    commitsAhead,
    isDirty,
    isExactRelease,
    isAheadOfLatest,
    repoUrl: REPO_URL,
  };
}

const config: StorybookConfig = {
  staticDirs: [path.resolve(repoRoot, '.storybook/public')],
  stories: excludeBenchmarks
    ? ['../src/stories/!(CrystalToolkit*Benchmark*).stories.@(ts|tsx)']
    : ['../src/**/*.stories.@(ts|tsx)'],
  addons: [],
  framework: '@storybook/react-vite',
  env: (existing) => ({
    ...existing,
    STORYBOOK_BUILD_INFO: JSON.stringify(resolveStorybookBuildInfo()),
  }),
};

export default config;
