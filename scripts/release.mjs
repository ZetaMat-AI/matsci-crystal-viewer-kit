import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DEFAULT_NPM_REGISTRY = 'https://registry.npmjs.org/';
const ENV_PUBLISH_LOCAL = '.env.publish.local';

const cwd = process.cwd();
const packageJsonPath = path.join(cwd, 'package.json');
const changelogPath = path.join(cwd, 'CHANGELOG.md');
const pkg = readJson(packageJsonPath);
const localEnv = loadDotEnvFile(path.join(cwd, ENV_PUBLISH_LOCAL));

const [, , command = 'help', ...restArgs] = process.argv;
const { positional, options } = parseArgs(restArgs);

const versionTarget = positional[0];
const preid = options.preid ?? 'rc';

main();

function main() {
  switch (command) {
    case 'prepare':
      ensureVersionTarget(versionTarget);
      prepareRelease({ versionTarget, preid, options });
      return;
    case 'publish':
      publishRelease(options);
      return;
    case 'release':
      ensureVersionTarget(versionTarget);
      prepareRelease({ versionTarget, preid, options });
      publishRelease(options);
      return;
    case 'changelog':
      ensureVersionTarget(versionTarget);
      writeChangelog({
        currentVersion: pkg.version,
        nextVersion: resolveNextVersion(pkg.version, versionTarget, preid),
        options,
      });
      return;
    case 'help':
    default:
      printHelp();
  }
}

function prepareRelease({ versionTarget, preid, options }) {
  ensureCleanWorktree(options);
  const currentVersion = pkg.version;
  const nextVersion = resolveNextVersion(pkg.version, versionTarget, preid);

  if (nextVersion === currentVersion) {
    throw new Error(`Next version must differ from current version ${currentVersion}.`);
  }

  if (!options.dryRun) {
    pkg.version = nextVersion;
    writeJson(packageJsonPath, pkg);
  }

  writeChangelog({ currentVersion, nextVersion, options });

  printSummary('Prepared release', {
    packageName: pkg.name,
    currentVersion,
    nextVersion,
    dryRun: options.dryRun,
  });
}

function publishRelease(options) {
  ensureCleanWorktree(options);

  const plan = resolvePublishPlan(options);

  if (!options.skipChecks) {
    runPackageManagerScript('typecheck');
    runPackageManagerScript('test');
    runPackageManagerScript('build');
  }

  const distDir = path.join(cwd, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('Build output directory "dist" does not exist. Run "pnpm build" first or omit --skip-checks.');
  }

  const needsStaging = shouldUseStagingDirectory(plan);

  printPublishSummary(plan, needsStaging);

  if (!needsStaging) {
    const publishArgs = buildNpmPublishArgs(plan, {
      cacheDir: path.join(cwd, '.npm-cache'),
      ignoreScripts: true,
    });
    runCommand('npm', publishArgs, { workdir: cwd });
    return;
  }

  const stageDir = createStagedPublishDir(plan);
  try {
    const publishArgs = buildNpmPublishArgs(plan, {
      cacheDir: path.join(cwd, '.npm-cache'),
      ignoreScripts: true,
    });
    runCommand('npm', publishArgs, { workdir: stageDir });
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

function resolvePublishPlan(options) {
  const target = options.target ?? 'npm';

  if (!['npm', 'mirror'].includes(target)) {
    throw new Error(`Unsupported publish target "${target}". Expected "npm" or "mirror".`);
  }

  if (target === 'mirror') {
    const registry = options.registry ?? getEnv('MIRROR_REGISTRY');
    if (!registry) {
      throw new Error(
        `Missing mirror registry. Set MIRROR_REGISTRY in ${ENV_PUBLISH_LOCAL} (see .env.publish.example) or pass --registry <url>.`
      );
    }

    const scope = options.scope ?? getEnv('MIRROR_SCOPE');
    const explicitPackageName = options.packageName ?? getEnv('MIRROR_PACKAGE_NAME');
    const packageName = explicitPackageName || (scope ? rewritePackageScope(pkg.name, scope) : pkg.name);
    const access = options.access ?? getEnv('MIRROR_ACCESS') ?? '';
    const userconfigRaw = options.userconfig ?? getEnv('MIRROR_NPMRC') ?? '';
    const userconfig = resolveOptionalFilePath(userconfigRaw, 'mirror npmrc');

    return {
      target,
      packageName,
      version: pkg.version,
      registry,
      access,
      userconfig,
      tag: options.tag ?? '',
      provenance: Boolean(options.provenance),
      dryRun: Boolean(options.dryRun),
    };
  }

  const registry = options.registry ?? getEnv('NPM_PUBLISH_REGISTRY') ?? pkg.publishConfig?.registry ?? DEFAULT_NPM_REGISTRY;
  const packageName = options.packageName ?? (options.scope ? rewritePackageScope(pkg.name, options.scope) : pkg.name);
  const access = options.access ?? pkg.publishConfig?.access ?? 'public';
  const userconfig = resolveOptionalFilePath(options.userconfig ?? getEnv('NPM_PUBLISH_NPMRC') ?? '', 'npmrc');

  return {
    target,
    packageName,
    version: pkg.version,
    registry,
    access,
    userconfig,
    tag: options.tag ?? '',
    provenance: Boolean(options.provenance),
    dryRun: Boolean(options.dryRun),
  };
}

function shouldUseStagingDirectory(plan) {
  if (plan.packageName !== pkg.name) {
    return true;
  }

  if (normalizeRegistry(plan.registry) !== normalizeRegistry(pkg.publishConfig?.registry ?? '')) {
    return true;
  }

  if (plan.target === 'mirror') {
    return true;
  }

  // Isolate from a local project .npmrc (e.g. npmmirror or private registry tokens) when publishing to public npm.
  if (fs.existsSync(path.join(cwd, '.npmrc'))) {
    return true;
  }

  return false;
}

function createStagedPublishDir(plan) {
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'matsci-release-'));

  fs.cpSync(path.join(cwd, 'dist'), path.join(stageDir, 'dist'), {
    recursive: true,
    filter: (sourcePath) => !sourcePath.endsWith('.map'),
  });

  for (const filename of [
    'README.md',
    'README.zh-CN.md',
    'LICENSE',
    'CHANGELOG.md',
    'llms.txt',
    'scene-schema.json',
  ]) {
    const src = path.join(cwd, filename);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(stageDir, filename));
    }
  }

  const stagedPkg = structuredClone(pkg);
  stagedPkg.name = plan.packageName;
  stagedPkg.publishConfig = {
    registry: plan.registry,
    ...(plan.access ? { access: plan.access } : {}),
  };

  if (stagedPkg.scripts && 'prepack' in stagedPkg.scripts) {
    delete stagedPkg.scripts.prepack;
  }

  writeJson(path.join(stageDir, 'package.json'), stagedPkg);
  return stageDir;
}

function buildNpmPublishArgs(plan, { cacheDir, ignoreScripts }) {
  const args = ['publish', '--registry', plan.registry, '--cache', cacheDir];

  if (ignoreScripts) {
    args.push('--ignore-scripts');
  }
  if (plan.access) {
    args.push('--access', plan.access);
  }
  if (plan.tag) {
    args.push('--tag', plan.tag);
  }
  if (plan.provenance) {
    args.push('--provenance');
  }
  if (plan.userconfig) {
    args.push('--userconfig', plan.userconfig);
  }
  if (plan.dryRun) {
    args.push('--dry-run');
  }

  return args;
}

function rewritePackageScope(packageName, scope) {
  const normalizedScope = scope.startsWith('@') ? scope : `@${scope}`;
  const unscopedName = packageName.startsWith('@') ? packageName.split('/').slice(1).join('/') : packageName;
  return `${normalizedScope}/${unscopedName}`;
}

function resolveOptionalFilePath(filePath, label) {
  if (!filePath) {
    return '';
  }

  const resolved = path.resolve(cwd, filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Configured ${label} file not found: ${resolved}`);
  }
  return resolved;
}

function normalizeRegistry(url) {
  return String(url || '').replace(/\/+$/, '');
}

function getEnv(key) {
  const value = process.env[key] ?? localEnv[key];
  return value && value.trim().length > 0 ? value.trim() : undefined;
}

function loadDotEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const env = {};
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key) {
      env[key] = value;
    }
  }

  return env;
}

function writeChangelog({ currentVersion, nextVersion, options }) {
  const notes = collectReleaseNotes({ currentVersion, nextVersion, options });
  const entry = renderChangelogEntry({
    packageName: pkg.name,
    version: nextVersion,
    notes,
    date: formatDate(new Date()),
  });

  const existing = fs.existsSync(changelogPath)
    ? fs.readFileSync(changelogPath, 'utf8')
    : '# Changelog\n\nAll notable changes to this package will be documented in this file.\n';

  const updated = upsertChangelogEntry(existing, entry, nextVersion);
  if (!options.dryRun) {
    fs.writeFileSync(changelogPath, updated);
  }
}

function collectReleaseNotes({ currentVersion, nextVersion, options }) {
  const manualNotes = getManualNotes(options);
  if (manualNotes.length > 0) {
    return manualNotes;
  }

  const gitNotes = getGitCommitSubjects();
  if (gitNotes.length > 0) {
    return gitNotes;
  }

  return [`Release ${pkg.name} ${nextVersion} (from ${currentVersion}).`];
}

function getManualNotes(options) {
  const notes = [];

  if (options.notes) {
    notes.push(...splitNotes(options.notes));
  }

  if (options.notesFile) {
    const notesFilePath = path.resolve(cwd, options.notesFile);
    const fileContents = fs.readFileSync(notesFilePath, 'utf8');
    notes.push(...splitNotes(fileContents));
  }

  return dedupe(notes);
}

function getGitCommitSubjects() {
  if (!isInsideGitRepo()) {
    return [];
  }

  const lastTag = tryRunCommand('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*']);
  const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
  const output = tryRunCommand('git', ['log', range, '--pretty=format:%s']);
  if (!output) {
    return [];
  }

  return dedupe(
    output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .filter((line) => !line.startsWith('Merge '))
  );
}

function ensureCleanWorktree(options) {
  if (options.allowDirty || !isInsideGitRepo()) {
    return;
  }

  const status = tryRunCommand('git', ['status', '--short']);
  if (status && status.trim().length > 0) {
    throw new Error('Working tree is not clean. Commit your changes or rerun with --allow-dirty.');
  }
}

function isInsideGitRepo() {
  return tryRunCommand('git', ['rev-parse', '--is-inside-work-tree']) === 'true';
}

function resolveNextVersion(currentVersion, target, preidValue) {
  if (isSemver(target)) {
    return target;
  }

  return bumpSemver(currentVersion, target, preidValue);
}

function bumpSemver(version, releaseType, preidValue) {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
  if (!match) {
    throw new Error(`Unsupported version format: ${version}`);
  }

  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);
  const prerelease = match[4] ?? null;

  switch (releaseType) {
    case 'patch':
      patch += 1;
      return `${major}.${minor}.${patch}`;
    case 'minor':
      minor += 1;
      patch = 0;
      return `${major}.${minor}.${patch}`;
    case 'major':
      major += 1;
      minor = 0;
      patch = 0;
      return `${major}.${minor}.${patch}`;
    case 'prepatch':
      patch += 1;
      return `${major}.${minor}.${patch}-${preidValue}.0`;
    case 'preminor':
      minor += 1;
      patch = 0;
      return `${major}.${minor}.${patch}-${preidValue}.0`;
    case 'premajor':
      major += 1;
      minor = 0;
      patch = 0;
      return `${major}.${minor}.${patch}-${preidValue}.0`;
    case 'prerelease':
      if (!prerelease) {
        patch += 1;
        return `${major}.${minor}.${patch}-${preidValue}.0`;
      }

      return incrementPrerelease(version, prerelease, preidValue);
    default:
      throw new Error(
        `Unsupported version target "${releaseType}". Use an explicit semver or one of patch, minor, major, prepatch, preminor, premajor, prerelease.`
      );
  }
}

function incrementPrerelease(version, prerelease, preidValue) {
  const parts = prerelease.split('.');
  const lastPart = parts.at(-1);
  const numeric = lastPart && /^\d+$/.test(lastPart) ? Number(lastPart) : null;

  if (parts[0] !== preidValue) {
    const baseVersion = version.split('-')[0];
    return `${baseVersion}-${preidValue}.0`;
  }

  if (numeric == null) {
    return `${version}.0`;
  }

  parts[parts.length - 1] = String(numeric + 1);
  return `${version.split('-')[0]}-${parts.join('.')}`;
}

function renderChangelogEntry({ packageName, version, notes, date }) {
  const bullets = notes.map((note) => `- ${note}`).join('\n');
  return `## ${version} - ${date}\n\nPackage: \`${packageName}\`\n\n${bullets}\n`;
}

function upsertChangelogEntry(existing, entry, version) {
  const normalized = existing.endsWith('\n') ? existing : `${existing}\n`;
  const header = '# Changelog';
  const sectionHeader = `## ${version} - `;

  if (!normalized.startsWith(header)) {
    return `${header}\n\nAll notable changes to this package will be documented in this file.\n\n${entry}`;
  }

  if (normalized.includes(sectionHeader)) {
    const pattern = new RegExp(`## ${escapeRegExp(version)} - [^\\n]+[\\s\\S]*?(?=\\n## |$)`, 'm');
    return normalized.replace(pattern, entry.trimEnd());
  }

  const marker = 'All notable changes to this package will be documented in this file.\n';
  if (normalized.includes(marker)) {
    return normalized.replace(marker, `${marker}\n${entry}\n`);
  }

  return `${normalized.trimEnd()}\n\n${entry}\n`;
}

function runPackageManagerScript(scriptName) {
  runCommand('npm', ['run', scriptName]);
}

function runCommand(commandName, args, { workdir = cwd } = {}) {
  const result = spawnSync(commandName, args, {
    cwd: workdir,
    stdio: 'inherit',
    shell: false,
  });

  if (result.status !== 0) {
    throw new Error(`Command failed: ${commandName} ${args.join(' ')}`);
  }
}

function tryRunCommand(commandName, args) {
  const result = spawnSync(commandName, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    shell: false,
  });

  if (result.status !== 0) {
    return '';
  }

  return result.stdout.trim();
}

function parseArgs(args) {
  const positionalValues = [];
  const parsedOptions = {};
  const booleanFlags = new Set(['dry-run', 'allow-dirty', 'skip-checks', 'provenance']);

  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];

    if (value === '--') {
      continue;
    }

    if (!value.startsWith('--')) {
      positionalValues.push(value);
      continue;
    }

    const optionName = value.slice(2);
    if (booleanFlags.has(optionName)) {
      parsedOptions[camelCase(optionName)] = true;
      continue;
    }

    const nextValue = args[index + 1];
    if (!nextValue || nextValue.startsWith('--')) {
      throw new Error(`Missing value for option --${optionName}`);
    }

    parsedOptions[camelCase(optionName)] = nextValue;
    index += 1;
  }

  return { positional: positionalValues, options: parsedOptions };
}

function ensureVersionTarget(target) {
  if (target) {
    return;
  }

  throw new Error('A version target is required. Use an explicit version like 0.2.0 or a bump keyword like patch.');
}

function printSummary(title, info) {
  console.log(`\n${title}`);
  console.log(`- package: ${info.packageName}`);
  console.log(`- current version: ${info.currentVersion}`);
  console.log(`- next version: ${info.nextVersion}`);
  console.log(`- dry run: ${info.dryRun ? 'yes' : 'no'}`);
  console.log(`- changelog: ${path.relative(cwd, changelogPath)}`);
}

function printPublishSummary(plan, staged) {
  console.log('\nPublish plan');
  console.log(`- target: ${plan.target}`);
  console.log(`- package: ${plan.packageName}@${plan.version}`);
  console.log(`- registry: ${plan.registry}`);
  console.log(`- access: ${plan.access || '(registry default)'}`);
  console.log(`- dist-tag: ${plan.tag || 'latest'}`);
  console.log(`- provenance: ${plan.provenance ? 'yes' : 'no'}`);
  console.log(`- mode: ${staged ? 'staged temp dir' : 'direct workspace'}`);
  console.log(`- dry run: ${plan.dryRun ? 'yes' : 'no'}`);
}

function printHelp() {
  console.log(`
Usage:
  pnpm release:prepare <version|patch|minor|major|prepatch|preminor|premajor|prerelease> [--notes "..."] [--notes-file path]
  pnpm release:publish:npm [--tag beta] [--provenance] [--dry-run] [--skip-checks]
  pnpm release:publish:mirror [--tag beta] [--dry-run] [--skip-checks]
  pnpm release <version-target> [--target npm|mirror] [--notes "..."] [--notes-file path] [--tag beta]

Options:
  --target        Publish target: npm (default) or mirror
  --registry      Override target npm registry URL
  --scope         Override npm scope when publishing (e.g. @internal)
  --package-name  Override full package name when publishing
  --access        npm publish access level (public | restricted)
  --userconfig    Path to a dedicated .npmrc file for authentication
  --provenance    Generate npm provenance attestation (public GitHub Actions)
  --notes         Inline release notes. Multiple lines become multiple bullets.
  --notes-file    Path to a markdown or text file with release notes.
  --preid         Prerelease identifier, default: rc
  --tag           npm dist-tag for publish, for example beta
  --dry-run       Preview writes or npm publish without sending the package
  --allow-dirty   Allow running release commands with uncommitted changes
  --skip-checks   Skip typecheck, test, and build during publish
`);
}

function splitNotes(value) {
  return value
    .replace(/\\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^\s*[-*]\s*/, '').trim())
    .filter((line) => line.length > 0);
}

function dedupe(values) {
  return [...new Set(values)];
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function camelCase(value) {
  return value.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

function isSemver(value) {
  return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}
