import { existsSync } from 'node:fs'
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import process from 'node:process'
import { chromium } from 'playwright'

const STORYBOOK_PORT = process.env.STORYBOOK_PORT ?? '6016'
const STORYBOOK_URL = process.env.STORYBOOK_URL ?? `http://127.0.0.1:${STORYBOOK_PORT}`
const STORY_ID = 'crystal-toolkit-viewer-performance-benchmarks--many-round-protocol'
const STORY_PATH = `/?path=/story/${STORY_ID}`
const REPO_DIR = fileURLToPath(new URL('..', import.meta.url))
const OUTPUT_DIR = join(REPO_DIR, 'benchmark-results')
const LEGACY_BASELINE_PATH = process.env.LEGACY_BASELINE_PATH ?? join(
  OUTPUT_DIR,
  'legacy-reference',
  'latest.json',
)
const README_EN_PATH = process.env.BENCHMARK_README_EN_PATH ?? join(REPO_DIR, 'README.md')
const README_ZH_PATH = process.env.BENCHMARK_README_PATH ?? join(REPO_DIR, 'README.zh-CN.md')
const TECHNICAL_DOC_PATH = process.env.TECHNICAL_DOC_PATH ?? join(
  REPO_DIR,
  'docs',
  'matsci-crystal-viewer-kit-technical-specification.md',
)
const MAX_WAIT_MS = Number(process.env.BENCHMARK_TIMEOUT_MS ?? 30 * 60 * 1000)
const POLL_MS = 2000
const BENCHMARK_PROTOCOL_VERSION = 'crystal-viewer-benchmark-v2'
const BENCHMARK_VIEWPORT = { width: 1280, height: 720 }
const BENCHMARK_DEVICE_SCALE_FACTOR = 1
const DOCUMENT_IMPROVEMENT_THRESHOLD = 0.2

const getStorybookPort = () => {
  try {
    const parsed = new URL(STORYBOOK_URL)
    return parsed.port || STORYBOOK_PORT
  } catch {
    return STORYBOOK_PORT
  }
}

const firstExecutable = async (paths) => {
  for (const path of paths) {
    try {
      await access(path)
      return path
    } catch {
      // Try the next known browser location.
    }
  }
  return null
}

const findChromiumExecutable = async () => {
  const explicit = process.env.CHROMIUM_EXECUTABLE_PATH
  if (explicit) return explicit

  const cacheDir = join(homedir(), 'Library', 'Caches', 'ms-playwright')
  let versions = []
  try {
    versions = await readdir(cacheDir)
  } catch {
    return null
  }
  const candidates = versions
    .filter((entry) => entry.startsWith('chromium-'))
    .sort()
    .reverse()
    .flatMap((entry) => [
      join(cacheDir, entry, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
      join(cacheDir, entry, 'chrome-mac', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
      join(cacheDir, entry, 'chrome-linux', 'chrome'),
    ])
  return firstExecutable(candidates)
}

const isStorybookReady = async () => {
  try {
    const response = await fetch(`${STORYBOOK_URL}/index.json`)
    if (!response.ok) return false
    const index = await response.json()
    return Boolean(index?.entries?.[STORY_ID])
  } catch {
    return false
  }
}

const startStorybookIfNeeded = async () => {
  if (await isStorybookReady()) return null

  const port = getStorybookPort()
  const child = spawn('pnpm', [
    'exec',
    'storybook',
    'dev',
    '--port',
    port,
    '--ci',
    '--disable-telemetry',
  ], {
    cwd: REPO_DIR,
    env: {
      ...process.env,
      STORYBOOK_EXCLUDE_BENCHMARKS: '0',
    },
    stdio: 'inherit',
  })
  const deadline = Date.now() + 120000
  while (Date.now() < deadline) {
    if (await isStorybookReady()) return child
    await sleep(1000)
  }
  child.kill('SIGTERM')
  throw new Error(`Storybook with benchmark story ${STORY_ID} did not become ready at ${STORYBOOK_URL}`)
}

const formatNumber = (value) => Number(value).toFixed(2)
const formatMiB = (value) => (typeof value === 'number' ? `${(value / 1024 / 1024).toFixed(1)} MiB` : 'n/a')
const formatMetricStats = (stats) => (stats ? `${formatNumber(stats.median)} / ${formatNumber(stats.p95)}` : 'n/a')
const formatMemoryStats = (stats) => (stats ? `${formatMiB(stats.median)} / ${formatMiB(stats.p95)}` : 'n/a')

const hasStrongReduction = (legacyStats, currentStats) => {
  if (!legacyStats || !currentStats) return false
  const isReduced = (legacyValue, currentValue) => typeof legacyValue === 'number'
    && typeof currentValue === 'number'
    && legacyValue > 0
    && (legacyValue - currentValue) / legacyValue >= DOCUMENT_IMPROVEMENT_THRESHOLD
  return isReduced(legacyStats.median, currentStats.median)
    && isReduced(legacyStats.p95, currentStats.p95)
}

const reductionLabelZh = (legacyStats, currentStats) => {
  const median = ((legacyStats.median - currentStats.median) / legacyStats.median) * 100
  const p95 = ((legacyStats.p95 - currentStats.p95) / legacyStats.p95) * 100
  return `中位数 ${median.toFixed(1)}%，P95 ${p95.toFixed(1)}%`
}

const reductionLabelEn = (legacyStats, currentStats) => {
  const median = ((legacyStats.median - currentStats.median) / legacyStats.median) * 100
  const p95 = ((legacyStats.p95 - currentStats.p95) / legacyStats.p95) * 100
  return `Median -${median.toFixed(1)}%, P95 -${p95.toFixed(1)}%`
}

const hasComparableProtocol = (report) => report?.protocol?.version === BENCHMARK_PROTOCOL_VERSION
  && report.protocol.roundCount === 30
  && report.protocol.interactiveRoundCount === 30
  && report.protocol.sampleCount === 8
  && report.protocol.warmupCount === 5
  && report.protocol.hoverEventCount === 240
  && report.protocol.lifecycleReplacements === 30
  && report.protocol.mountWidth === 800
  && report.protocol.mountHeight === 600
  && report.protocol.sphereSegments === 20
  && report.protocol.deviceScaleFactor === BENCHMARK_DEVICE_SCALE_FACTOR

const getLegacyScenario = (legacy, atomCount) =>
  legacy?.static?.find((scenario) => scenario.atomCount === atomCount) ?? null

const buildStrongImprovementRows = (report, legacy) => {
  if (!hasComparableProtocol(report) || !hasComparableProtocol(legacy)) return []

  const rows = []
  for (const scenario of report.static) {
    const legacyScenario = getLegacyScenario(legacy, scenario.atomCount)
    if (!legacyScenario) continue
    const entries = [
      ['构建耗时 (ms)', 'Build time (ms)', legacyScenario.summary.buildMs, scenario.summary.buildMs],
      ['draw calls', 'Draw calls', legacyScenario.summary.drawCalls, scenario.summary.drawCalls],
    ]
    for (const [metricZh, metricEn, legacyStats, currentStats] of entries) {
      if (!hasStrongReduction(legacyStats, currentStats)) continue
      rows.push({
        sceneZh: `${scenario.atomCount.toLocaleString()} 原子静态`,
        sceneEn: `${scenario.atomCount.toLocaleString()} static atoms`,
        metricZh,
        metricEn,
        legacyStats,
        currentStats,
      })
    }
  }

  const interactiveEntries = [
    ['构建耗时 (ms)', 'Build time (ms)', legacy.interactive?.summary?.buildMs, report.interactive?.summary?.buildMs],
    ['hover raycast 次数', 'Hover raycasts (240 moves)', legacy.interactive?.summary?.hoverRaycasts, report.interactive?.summary?.hoverRaycasts],
    ['draw calls', 'Draw calls', legacy.interactive?.summary?.drawCalls, report.interactive?.summary?.drawCalls],
  ]
  for (const [metricZh, metricEn, legacyStats, currentStats] of interactiveEntries) {
    if (!hasStrongReduction(legacyStats, currentStats)) continue
    rows.push({
      sceneZh: '1,000 原子交互',
      sceneEn: '1,000 interactive atoms',
      metricZh,
      metricEn,
      legacyStats,
      currentStats,
    })
  }

  const lifecycleEntries = [
    ['geometry 峰值', 'Peak geometries', legacy.lifecycle?.peakGeometry, report.lifecycle?.peakGeometry],
    ['geometry 最终值', 'Final geometries', legacy.lifecycle?.finalGeometry, report.lifecycle?.finalGeometry],
  ]
  for (const [metricZh, metricEn, legacyStats, currentStats] of lifecycleEntries) {
    if (!hasStrongReduction(legacyStats, currentStats)) continue
    rows.push({
      sceneZh: '30 x 30 生命周期替换',
      sceneEn: '30 x 30 scene replacements',
      metricZh,
      metricEn,
      legacyStats,
      currentStats,
    })
  }
  return rows
}

const buildMergedReportMarkdown = (report, legacy = null) => {
  const comparable = hasComparableProtocol(report) && hasComparableProtocol(legacy)
  const threeLabel = report.environment?.threeRevision ? `r${report.environment.threeRevision}` : 'unknown'
  const lines = [
    '# Crystal Toolkit 多轮性能基准报告',
    '',
    `- 完成时间：${report.environment.completedAt}`,
    `- Three.js 版本：${threeLabel}`,
    `- DPR：${report.environment.devicePixelRatio}`,
    `- JS Heap 可用：${report.environment.heapAvailable ? '是' : '否'}`,
    `- 协议：${report.protocol.version}（${report.protocol.roundCount} 轮；每轮 ${report.protocol.warmupCount} 帧预热、${report.protocol.sampleCount} 个双帧样本 + 同步渲染 CPU 提交耗时；每场景末轮销毁后静默观察 3 秒 / 6 秒，不注入人工压力缓冲污染跨轮堆内存）`,
    '',
    '## 旧实现与新实现的同协议对照（v2）',
    '',
    comparable
      ? `旧实现基线来自 \`benchmark-results/legacy-reference/latest.json\`（完成时间：${legacy.environment?.completedAt ?? 'unknown'}），与当前组件库执行相同 \`${BENCHMARK_PROTOCOL_VERSION}\` 协议（30 轮、800×600 画布、DPR 1、20 分段球体、240 次悬停输入、30×30 替换）。`
      : '未找到满足同协议契约的旧实现基线报告，仅列出当前组件库实测值。',
    '',
    '| 场景 | 旧实现构建耗时 (ms) | 新实现构建耗时 (ms) | 旧实现 draw calls / geometry | 新实现 draw calls / geometry | 量化结论 |',
    '| --- | ---: | ---: | ---: | ---: | --- |',
    ...report.static.map((scenario) => {
      const legacyScenario = comparable ? getLegacyScenario(legacy, scenario.atomCount) : null
      const legacyBuild = legacyScenario ? formatMetricStats(legacyScenario.summary.buildMs) : 'n/a'
      const legacyDraw = legacyScenario
        ? `${formatNumber(legacyScenario.summary.drawCalls.median)} / ${formatNumber(legacyScenario.summary.geometries.median)}`
        : 'n/a'
      const note = legacyScenario
        ? `draw calls ${reductionLabelZh(legacyScenario.summary.drawCalls, scenario.summary.drawCalls)}；构建耗时 ${reductionLabelZh(legacyScenario.summary.buildMs, scenario.summary.buildMs)}`
        : '实例化路径已确认'
      return `| ${scenario.atomCount.toLocaleString()} 原子静态 | ${legacyBuild} | ${formatMetricStats(scenario.summary.buildMs)} | ${legacyDraw} | ${formatNumber(scenario.summary.drawCalls.median)} / ${formatNumber(scenario.summary.geometries.median)} | ${note} |`
    }),
    (() => {
      const legacyInteractive = comparable ? legacy.interactive?.summary : null
      const legacyBuild = legacyInteractive ? formatMetricStats(legacyInteractive.buildMs) : 'n/a'
      const legacyDraw = legacyInteractive
        ? `${formatNumber(legacyInteractive.drawCalls.median)} / ${formatNumber(legacyInteractive.geometries.median)}`
        : 'n/a'
      const note = legacyInteractive
        ? `hover raycast ${formatNumber(legacyInteractive.hoverRaycasts.median)} → ${formatNumber(report.interactive.summary.hoverRaycasts.median)}（${reductionLabelZh(legacyInteractive.hoverRaycasts, report.interactive.summary.hoverRaycasts)}）；draw calls ${reductionLabelZh(legacyInteractive.drawCalls, report.interactive.summary.drawCalls)}`
        : `240 次指针事件合并为 ${formatNumber(report.interactive.summary.hoverRaycasts.median)} 次拾取`
      return `| 1,000 原子交互 | ${legacyBuild} | ${formatMetricStats(report.interactive.summary.buildMs)} | ${legacyDraw} | ${formatNumber(report.interactive.summary.drawCalls.median)} / ${formatNumber(report.interactive.summary.geometries.median)} | ${note} |`
    })(),
    '',
    '## 静态场景（v2 合成基准）',
    '',
    '| 原子数 | 构建耗时中位数 / P95 | 渲染 CPU 提交中位数 / P95 | 帧间隔中位数 / P95 | draw calls | geometry | triangles |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.static.map((scenario) => `| ${scenario.atomCount.toLocaleString()} | ${formatMetricStats(scenario.summary.buildMs)} ms | ${formatMetricStats(scenario.summary.renderCpuMs)} ms | ${formatMetricStats(scenario.summary.medianFrameMs)} ms | ${formatNumber(scenario.summary.drawCalls.median)} | ${formatNumber(scenario.summary.geometries.median)} | ${scenario.summary.triangles ? scenario.summary.triangles.median.toFixed(0) : 'n/a'} |`),
    '',
    '## 交互场景（v2 合成基准）',
    '',
    `- 构建耗时中位数 / P95：${formatMetricStats(report.interactive.summary.buildMs)} ms`,
    `- 渲染 CPU 提交中位数 / P95：${formatMetricStats(report.interactive.summary.renderCpuMs)} ms`,
    `- 帧间隔中位数 / P95：${formatMetricStats(report.interactive.summary.medianFrameMs)} ms`,
    `- hover raycast 中位数 / P95：${formatMetricStats(report.interactive.summary.hoverRaycasts)}（240 次连续 mousemove）`,
    `- draw calls / geometry：${formatNumber(report.interactive.summary.drawCalls.median)} / ${formatNumber(report.interactive.summary.geometries.median)}`,
  ]

  if (report.realWorld) {
    const { realCrystal, incrementalSettings, multiPointHighlights } = report.realWorld
    lines.push(
      '',
      '## 真实晶体与高频交互扩展基准',
      '',
      '| 场景 | 关键耗时（30 轮中位数 / P95） | 渲染资源 / 稳定性 |',
      '| --- | ---: | --- |',
      `| 真实多图层晶体 ${realCrystal.formula}（${realCrystal.layers.join('/')} + inset 轴） | 构建 ${formatMetricStats(realCrystal.summary.buildMs)} ms；渲染 CPU ${formatMetricStats(realCrystal.summary.renderCpuMs)} ms | draw calls ${formatNumber(realCrystal.summary.drawCalls.median)}，geometry ${formatNumber(realCrystal.summary.geometries.median)}；30 次替换 geometry 峰/终 ${realCrystal.replacementCheck.peakGeometry} / ${realCrystal.replacementCheck.finalGeometry} |`,
      `| 增量设置更新 \`updateSettings\`（background + defaultZoom × ${incrementalSettings.roundCount} 轮） | ${formatMetricStats(incrementalSettings.updateMs)} ms | 触发重建 ${incrementalSettings.rebuiltCount} 次；geometry ${incrementalSettings.initialGeometries} → ${incrementalSettings.finalGeometries} |`,
      `| 多点原子高亮 \`setHighlights\`（${multiPointHighlights.formula} 4 位点开启/清除 × ${multiPointHighlights.roundCount} 轮） | 开启 ${formatMetricStats(multiPointHighlights.syncMs)} ms；清除 ${formatMetricStats(multiPointHighlights.clearMs)} ms | geometry 基线/峰值/清除后 ${multiPointHighlights.baselineGeometries} / ${multiPointHighlights.peakGeometries} / ${multiPointHighlights.finalGeometries} |`,
    )
  }

  lines.push(
    '',
    '## JS Heap（MiB）',
    '',
    '| 场景 | 构建后（30 轮中位数 / P95） | 销毁后一帧（30 轮中位数 / P95） | 末轮销毁 3 秒后 | 末轮销毁 6 秒后 | 末轮 6 秒相对构建差值 |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...report.static.map((scenario) => `| ${scenario.atomCount.toLocaleString()} 原子静态 | ${formatMemoryStats(scenario.summary.memoryAfterBuild)} | ${formatMemoryStats(scenario.summary.memoryAfterDestroy)} | ${formatMiB(scenario.reclamation?.after3Seconds)} | ${formatMiB(scenario.reclamation?.after6Seconds)} | ${formatMiB(scenario.reclamation?.delta6Seconds)} |`),
    `| 1,000 原子交互 | ${formatMemoryStats(report.interactive.summary.memoryAfterBuild)} | ${formatMemoryStats(report.interactive.summary.memoryAfterDestroy)} | ${formatMiB(report.interactive.reclamation?.after3Seconds)} | ${formatMiB(report.interactive.reclamation?.after6Seconds)} | ${formatMiB(report.interactive.reclamation?.delta6Seconds)} |`,
    '',
    '## 生命周期（30 轮 × 30 次同名场景替换）',
    '',
    `- geometry 峰值中位数 / P95：${formatMetricStats(report.lifecycle.peakGeometry)}${comparable && legacy.lifecycle ? `（旧版：${formatMetricStats(legacy.lifecycle.peakGeometry)}）` : ''}`,
    `- geometry 最终值中位数 / P95：${formatMetricStats(report.lifecycle.finalGeometry)}${comparable && legacy.lifecycle ? `（旧版：${formatMetricStats(legacy.lifecycle.finalGeometry)}）` : ''}`,
    `- texture 峰值中位数 / P95：${formatMetricStats(report.lifecycle.peakTexture)}`,
    `- 销毁后一帧 JS Heap 30 轮趋势（首轮 / 末轮 / 总差值 / 每轮线性斜率）：${formatMiB(report.lifecycle.stableHeapTrend.first)} / ${formatMiB(report.lifecycle.stableHeapTrend.last)} / ${formatMiB(report.lifecycle.stableHeapTrend.delta)} / ${formatMiB(report.lifecycle.stableHeapTrend.slopePerRound)}`,
    `- 末轮销毁后 3 秒 / 6 秒 JS Heap：${formatMiB(report.lifecycle.reclamation?.after3Seconds)} / ${formatMiB(report.lifecycle.reclamation?.after6Seconds)}`,
    '',
    '说明：帧间隔受浏览器 VSync 节拍约束（如 60Hz/120Hz 下界），渲染 CPU 提交耗时用于观察不含 VSync 等待的主线程 `renderScene()` 开销；JS Heap 受 V8 GC 调度与页面基线影响，不能替代 Chrome Heap Snapshot；`renderer.info.memory` 仅代表 Three.js 可观测 geometry/texture 计数。',
    '',
  )
  return lines.join('\n')
}

const replaceBenchmarkBlock = (source, block) => {
  const start = '<!-- BENCHMARK_RESULTS_START -->'
  const end = '<!-- BENCHMARK_RESULTS_END -->'
  const startIndex = source.indexOf(start)
  const endIndex = source.indexOf(end)
  if (startIndex < 0 || endIndex < startIndex) {
    throw new Error('Benchmark document markers were not found')
  }
  return `${source.slice(0, startIndex)}${start}\n${block.trim()}\n\n${end}${source.slice(endIndex + end.length)}`
}

const buildRealWorldBlockZh = (report) => {
  if (!report.realWorld) return ''
  const { realCrystal, incrementalSettings, multiPointHighlights } = report.realWorld
  const static10k = report.static.find((item) => item.atomCount === 10000)
  return `#### 主线程渲染提交与真实场景实测（Three.js r${report.environment?.threeRevision ?? '?'}）

除上述 v2 合成对照外，本次同时记录了不含 VSync 等待的同步 \`renderScene()\` CPU 提交耗时与真实多图层场景（30 轮中位数 / P95）：

| 场景 | 关键耗时（中位数 / P95） | 资源与稳定性 |
| --- | ---: | --- |
${static10k ? `| 10,000 原子静态渲染提交 | 构建 ${formatMetricStats(static10k.summary.buildMs)} ms；渲染 CPU ${formatMetricStats(static10k.summary.renderCpuMs)} ms | draw calls ${formatNumber(static10k.summary.drawCalls.median)}，geometry ${formatNumber(static10k.summary.geometries.median)} |\n` : ''}| 真实多图层晶体 ${realCrystal.formula}（${realCrystal.layers.join('/')} + inset 轴） | 构建 ${formatMetricStats(realCrystal.summary.buildMs)} ms；渲染 CPU ${formatMetricStats(realCrystal.summary.renderCpuMs)} ms | draw calls ${formatNumber(realCrystal.summary.drawCalls.median)}，geometry ${formatNumber(realCrystal.summary.geometries.median)}；30 次替换后 geometry ${realCrystal.replacementCheck.peakGeometry} / ${realCrystal.replacementCheck.finalGeometry} |
| 增量设置更新 \`updateSettings\`（background + defaultZoom） | ${formatMetricStats(incrementalSettings.updateMs)} ms | 触发重建 ${incrementalSettings.rebuiltCount} 次；geometry ${incrementalSettings.initialGeometries} → ${incrementalSettings.finalGeometries} |
| 多点原子高亮 \`setHighlights\`（${multiPointHighlights.formula} 4 位点开启/清除） | 开启 ${formatMetricStats(multiPointHighlights.syncMs)} ms；清除 ${formatMetricStats(multiPointHighlights.clearMs)} ms | geometry 基线/峰值/清除后 ${multiPointHighlights.baselineGeometries} / ${multiPointHighlights.peakGeometries} / ${multiPointHighlights.finalGeometries} |`
}

const buildDocumentBenchmarkBlockZh = (report, formal = false, legacy = null) => {
  const resultHeading = formal ? '### 8.4 当前版本最新 30 轮结果' : '### 最新 30 轮性能结果'
  const threeLabel = report.environment?.threeRevision ? `Three.js r${report.environment.threeRevision}` : '当前 Three.js'
  const environment = formal
    ? `本次测试基于 ${threeLabel}（完成时间：${report.environment.completedAt}），使用当前基准报告记录的设备、浏览器 WebGL、DPR 1、球体分段 20 与关闭显式标签参数。表中格式为“30 轮中位数 / P95”。`
    : `测试环境以本次自动报告中的 \`environment\` 字段为准（${threeLabel}，完成时间：${report.environment.completedAt}）。表中格式为“30 轮中位数 / P95”。`
  const protocolStatus = hasComparableProtocol(report) && hasComparableProtocol(legacy)
    ? '旧版参考实现与当前组件库均使用统一 `crystal-viewer-benchmark-v2` 基准契约，可以比较大规模静态渲染、高频悬停输入和重复场景替换。'
    : '当前旧版固定报告来自旧协议，不用于量化结论；完成统一协议补测后，脚本将自动恢复可比较状态。'
  const strongImprovementRows = buildStrongImprovementRows(report, legacy)
  const strongImprovementBlock = strongImprovementRows.length > 0
    ? `#### 已验证的明显改善项（同协议 v2 对照）

下表仅保留旧版和新版在相同 v2 协议下都完成 30 轮、且中位数与 P95 均至少改善 ${(DOCUMENT_IMPROVEMENT_THRESHOLD * 100).toFixed(0)}% 的指标。其余结果保留在原始报告 \`benchmark-results/latest.md\` 中，不作为正文优化结论。

| 场景 | 指标 | 旧版中位数 / P95 | 新版中位数 / P95 | 降幅 |
| --- | --- | ---: | ---: | --- |
${strongImprovementRows.map(({ sceneZh, metricZh, legacyStats, currentStats }) => `| ${sceneZh} | ${metricZh} | ${formatMetricStats(legacyStats)} | ${formatMetricStats(currentStats)} | ${reductionLabelZh(legacyStats, currentStats)} |`).join('\n')}`
    : '本次同协议对照中没有同时满足中位数与 P95 至少改善 20% 的指标，因此正文不列详细性能数据。'
  const realWorldBlock = buildRealWorldBlockZh(report)

  return `${resultHeading}

${environment}

#### 对比范围

${protocolStatus}

- 大规模静态场景：观察实例化批处理对构建阶段、主线程渲染提交和 draw calls 的影响。
- 高频交互：在同一组连续 240 次指针输入下，观察 hover 拾取是否按帧合并。
- 生命周期：在 30 轮 × 30 次重复场景替换后观察 geometry、texture 和末轮静默 Heap 快照，排查资源持续累积。
- 真实工作流扩展：实测含原子/化学键/多面体/晶胞/坐标轴小窗的真实晶体结构、\`updateSettings\` 增量更新以及 \`setHighlights\` 多点高亮切换。

${strongImprovementBlock}
${realWorldBlock ? `\n${realWorldBlock}\n` : ''}
完整原始报告仍由基准脚本保存于 \`benchmark-results/latest.json\` 与 \`benchmark-results/latest.md\`，用于版本回归和审计；JS Heap 仅表示 JavaScript 堆，不代表系统内存或 GPU VRAM，因此不纳入正文的详细性能对比。

${formal ? '### 8.5 数据解释限制' : ''}`.trim()
}

const buildDocumentBenchmarkBlockEn = (report, legacy = null) => {
  const threeLabel = report.environment?.threeRevision ? `Three.js r${report.environment.threeRevision}` : 'current Three.js'
  const strongImprovementRows = buildStrongImprovementRows(report, legacy)
  const comparableBlock = strongImprovementRows.length > 0
    ? `#### Verified A/B Improvements (\`${BENCHMARK_PROTOCOL_VERSION}\`, 30 rounds each)

Measured in headless Chromium (1280×720 viewport, 800×600 canvas, DPR 1, ${threeLabel}, completed ${report.environment.completedAt}). Only metrics where both median and P95 improved by at least ${(DOCUMENT_IMPROVEMENT_THRESHOLD * 100).toFixed(0)}% under the identical v2 contract are listed below (format: \`median / P95\`):

| Scenario | Metric | Legacy Reference | Current Kit | Improvement |
| --- | --- | ---: | ---: | --- |
${strongImprovementRows.map(({ sceneEn, metricEn, legacyStats, currentStats }) => `| ${sceneEn} | ${metricEn} | ${formatMetricStats(legacyStats)} | ${formatMetricStats(currentStats)} | ${reductionLabelEn(legacyStats, currentStats)} |`).join('\n')}`
    : `Measured in headless Chromium (${threeLabel}, completed ${report.environment.completedAt}). Full raw metrics are stored in \`benchmark-results/latest.md\`.`

  const static10k = report.static.find((item) => item.atomCount === 10000)
  const realWorldBlock = report.realWorld
    ? `#### Main-Thread Render CPU & Real-World Workflows (30 rounds, \`median / P95\`)

In addition to the synthetic v2 contract, the suite measures VSync-free synchronous \`renderScene()\` CPU submission time and representative production workflows:

| Scenario | Key Timing (\`median / P95\`) | Resources & Stability |
| --- | ---: | --- |
${static10k ? `| 10,000 static atoms (instanced) | Build ${formatMetricStats(static10k.summary.buildMs)} ms; render CPU ${formatMetricStats(static10k.summary.renderCpuMs)} ms | ${formatNumber(static10k.summary.drawCalls.median)} draw call, ${formatNumber(static10k.summary.geometries.median)} geometry |\n` : ''}| Multi-layer crystal \`${report.realWorld.realCrystal.formula}\` (${report.realWorld.realCrystal.layers.join('/')}, inset axes) | Build ${formatMetricStats(report.realWorld.realCrystal.summary.buildMs)} ms; render CPU ${formatMetricStats(report.realWorld.realCrystal.summary.renderCpuMs)} ms | ${formatNumber(report.realWorld.realCrystal.summary.drawCalls.median)} draw calls, ${formatNumber(report.realWorld.realCrystal.summary.geometries.median)} geometries; 30× replace peak/final ${report.realWorld.realCrystal.replacementCheck.peakGeometry}/${report.realWorld.realCrystal.replacementCheck.finalGeometry} |
| Incremental \`updateSettings\` (background + zoom) | ${formatMetricStats(report.realWorld.incrementalSettings.updateMs)} ms | ${report.realWorld.incrementalSettings.rebuiltCount} scene rebuilds; geometries ${report.realWorld.incrementalSettings.initialGeometries} → ${report.realWorld.incrementalSettings.finalGeometries} |
| Multi-point \`setHighlights\` (\`${report.realWorld.multiPointHighlights.formula}\`, 4 sites on/off) | Apply ${formatMetricStats(report.realWorld.multiPointHighlights.syncMs)} ms; clear ${formatMetricStats(report.realWorld.multiPointHighlights.clearMs)} ms | Geometries base/peak/cleared ${report.realWorld.multiPointHighlights.baselineGeometries} / ${report.realWorld.multiPointHighlights.peakGeometries} / ${report.realWorld.multiPointHighlights.finalGeometries} |`
    : ''

  return `${comparableBlock}
${realWorldBlock ? `\n${realWorldBlock}\n` : ''}
Full raw JSON and Markdown reports are stored in [benchmark-results/latest.json](./benchmark-results/latest.json) and [benchmark-results/latest.md](./benchmark-results/latest.md).`.trim()
}

const syncDocuments = async (report, legacy = null) => {
  const readAndReplace = async (targetPath, block) => {
    if (!existsSync(targetPath)) return
    const source = await readFile(targetPath, 'utf8')
    if (
      !source.includes('<!-- BENCHMARK_RESULTS_START -->') ||
      !source.includes('<!-- BENCHMARK_RESULTS_END -->')
    ) {
      console.warn(`Skipping benchmark doc sync (markers not found): ${targetPath}`)
      return
    }
    await writeFile(targetPath, replaceBenchmarkBlock(source, block))
  }
  await readAndReplace(README_EN_PATH, buildDocumentBenchmarkBlockEn(report, legacy))
  await readAndReplace(README_ZH_PATH, buildDocumentBenchmarkBlockZh(report, false, legacy))
  await readAndReplace(TECHNICAL_DOC_PATH, buildDocumentBenchmarkBlockZh(report, true, legacy))

  const agentAssetsScript = join(REPO_DIR, 'scripts', 'generate-agent-assets.mjs')
  if (existsSync(agentAssetsScript)) {
    execFileSync(process.execPath, [agentAssetsScript, '--sync-root'], {
      cwd: REPO_DIR,
      stdio: 'inherit',
    })
  }
}

const getBenchmarkFrame = (page) =>
  page.frames().find((frame) => frame.url().includes('/iframe.html'))

const readStatus = async (frame) => {
  const text = await frame.locator('body').innerText()
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  return lines.find((line) => line === '已完成' || line.startsWith('运行失败：') || line.includes('/30')) ?? lines.slice(0, 5).join(' ')
}

const readJsonIfPresent = async (path) => {
  if (!existsSync(path)) return null
  return JSON.parse(await readFile(path, 'utf8'))
}

const run = async () => {
  if (process.argv.includes('--sync-only')) {
    const report = await readJsonIfPresent(join(OUTPUT_DIR, 'latest.json'))
    const legacy = await readJsonIfPresent(LEGACY_BASELINE_PATH)
    if (!report) throw new Error(`Current benchmark report not found: ${join(OUTPUT_DIR, 'latest.json')}`)
    await writeFile(join(OUTPUT_DIR, 'latest.md'), buildMergedReportMarkdown(report, legacy))
    await syncDocuments(report, legacy)
    console.log(`Synchronized markdown & documents with legacy baseline: ${LEGACY_BASELINE_PATH}`)
    return
  }

  const storybook = await startStorybookIfNeeded()
  const executablePath = await findChromiumExecutable()
  if (!executablePath) {
    throw new Error('Chromium executable not found. Run `pnpm exec playwright install chromium` or set CHROMIUM_EXECUTABLE_PATH.')
  }
  const browser = await chromium.launch({ executablePath, headless: true })
  try {
    const context = await browser.newContext({
      viewport: BENCHMARK_VIEWPORT,
      deviceScaleFactor: BENCHMARK_DEVICE_SCALE_FACTOR,
    })
    const page = await context.newPage()
    await page.goto(`${STORYBOOK_URL}${STORY_PATH}`, { waitUntil: 'domcontentloaded' })
    const deadline = Date.now() + MAX_WAIT_MS
    let frame = getBenchmarkFrame(page)
    while (!frame && Date.now() < deadline) {
      await sleep(1000)
      frame = getBenchmarkFrame(page)
    }
    if (!frame) throw new Error('Storybook benchmark iframe was not found')

    await frame.getByRole('button', { name: '运行完整基准' }).click()
    let lastStatus = ''
    while (Date.now() < deadline) {
      const status = await readStatus(frame)
      if (status !== lastStatus) {
        process.stdout.write(`[benchmark] ${status}\n`)
        lastStatus = status
      }
      if (status === '已完成') break
      if (status.startsWith('运行失败：')) throw new Error(status)
      await sleep(POLL_MS)
    }
    if (Date.now() >= deadline) throw new Error('Benchmark timeout exceeded')

    const report = await frame.evaluate(() => window.__CRYSTAL_TOOLKIT_MANY_ROUND_REPORT__)
    if (!report) throw new Error('Benchmark completed without an exported report')

    const legacy = await readJsonIfPresent(LEGACY_BASELINE_PATH)
    const mergedMarkdown = buildMergedReportMarkdown(report, legacy)

    await mkdir(OUTPUT_DIR, { recursive: true })
    await writeFile(join(OUTPUT_DIR, 'latest.json'), `${JSON.stringify(report, null, 2)}\n`)
    await writeFile(join(OUTPUT_DIR, 'latest.md'), mergedMarkdown)
    await syncDocuments(report, legacy)
    console.log(`JSON: ${join(OUTPUT_DIR, 'latest.json')}`)
    console.log(`Markdown: ${join(OUTPUT_DIR, 'latest.md')}`)
    console.log(`README (EN): ${README_EN_PATH}`)
    console.log(`README (ZH): ${README_ZH_PATH}`)
    if (existsSync(TECHNICAL_DOC_PATH)) console.log(`Technical document: ${TECHNICAL_DOC_PATH}`)
  } finally {
    await browser.close()
    if (storybook) storybook.kill('SIGTERM')
  }
}

if (!existsSync(new URL('../node_modules/playwright/package.json', import.meta.url))) {
  throw new Error('Playwright is not installed. Run pnpm install first.')
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
