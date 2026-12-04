import { useCallback, useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as THREE from 'three'
import { Scene } from '../index'
import { demoFixtures } from '../demo/fixtureIndex'
import { downloadBlob, downloadJSON } from '../utils/download'
import { Renderer, type JSON3DObject, type ThreePosition } from '../components/crystal-toolkit/scene/constants'
import type { SceneJsonObject } from '../components/crystal-toolkit/scene/scene-types'
import './viewer-story.css'

const ATOM_COUNTS = [1000, 5000, 10000] as const
const ROUND_COUNT = 30
const SAMPLE_COUNT = 8
const WARMUP_COUNT = 5
const HOVER_EVENT_COUNT = 240
const LIFECYCLE_REPLACEMENTS = 30
const MEMORY_SHORT_DELAY_MS = 3000
const MEMORY_LONG_DELAY_MS = 6000
const BENCHMARK_MOUNT_WIDTH = 800
const BENCHMARK_MOUNT_HEIGHT = 600

type MemorySample = number | null

type ReclamationSnapshot = {
  afterBuild: MemorySample
  afterDestroy: MemorySample
  after3Seconds: MemorySample
  after6Seconds: MemorySample
  delta3Seconds: MemorySample
  delta6Seconds: MemorySample
}

type FrameStats = {
  buildMs: number
  medianMs: number
  p95Ms: number
  p99Ms: number
  meanMs: number
  stdevMs: number
  renderCpuMedianMs: number
  renderCpuP95Ms: number
  drawCalls: number
  geometries: number
  textures: number
  triangles: number
  memory: {
    before: MemorySample
    afterBuild: MemorySample
    afterDestroy: MemorySample
    after3Seconds: MemorySample
    after6Seconds: MemorySample
  }
}

type InteractiveRound = FrameStats & { hoverRaycasts: number }

type LifecycleRound = {
  geometryCounts: number[]
  textureCounts: number[]
  memory: {
    before: MemorySample
    afterBuild: MemorySample
    afterDestroy: MemorySample
    after3Seconds: MemorySample
    after6Seconds: MemorySample
  }
}

type NumberStats = {
  n: number
  mean: number
  median: number
  p95: number
  p99: number
  stdev: number
  min: number
  max: number
}

type ScenarioResult = {
  atomCount: number
  rounds: FrameStats[]
  reclamation: ReclamationSnapshot
  summary: {
    buildMs: NumberStats
    medianFrameMs: NumberStats
    p95FrameMs: NumberStats
    p99FrameMs: NumberStats
    renderCpuMs: NumberStats
    renderCpuP95Ms: NumberStats
    drawCalls: NumberStats
    geometries: NumberStats
    textures: NumberStats
    triangles: NumberStats
    memoryAfterBuild: NumberStats | null
    memoryAfterDestroy: NumberStats | null
    memoryAfter3Seconds: NumberStats | null
    memoryAfter6Seconds: NumberStats | null
    stableDelta3Seconds: NumberStats | null
    stableDelta6Seconds: NumberStats | null
  }
}

type LifecycleResult = {
  rounds: LifecycleRound[]
  reclamation: ReclamationSnapshot
  peakGeometry: NumberStats
  finalGeometry: NumberStats
  peakTexture: NumberStats
  finalTexture: NumberStats
  memoryAfterBuild: NumberStats | null
  memoryAfterDestroy: NumberStats | null
  memoryAfter3Seconds: NumberStats | null
  memoryAfter6Seconds: NumberStats | null
  stableDelta6Seconds: NumberStats | null
  stableHeapTrend: {
    first: MemorySample
    last: MemorySample
    delta: MemorySample
    slopePerRound: MemorySample
  }
}

type RealCrystalBenchmarkResult = {
  fixtureId: string
  formula: string
  layers: string[]
  extractAxis: boolean
  rounds: FrameStats[]
  summary: {
    buildMs: NumberStats
    medianFrameMs: NumberStats
    p95FrameMs: NumberStats
    renderCpuMs: NumberStats
    renderCpuP95Ms: NumberStats
    drawCalls: NumberStats
    geometries: NumberStats
    textures: NumberStats
    triangles: NumberStats
  }
  replacementCheck: {
    replacements: number
    peakGeometry: number
    finalGeometry: number
    peakTexture: number
    finalTexture: number
  }
}

type IncrementalSettingsBenchmarkResult = {
  fixtureId: string
  formula: string
  roundCount: number
  updateMs: NumberStats
  rebuiltCount: number
  initialGeometries: number
  finalGeometries: number
  initialDrawCalls: number
  finalDrawCalls: number
}

type MultiPointHighlightsBenchmarkResult = {
  fixtureId: string
  formula: string
  roundCount: number
  highlightedSites: number[]
  syncMs: NumberStats
  clearMs: NumberStats
  baselineGeometries: number
  peakGeometries: number
  finalGeometries: number
  baselineDrawCalls: number
  peakDrawCalls: number
  finalDrawCalls: number
}

type RealWorldSuiteResult = {
  realCrystal: RealCrystalBenchmarkResult
  incrementalSettings: IncrementalSettingsBenchmarkResult
  multiPointHighlights: MultiPointHighlightsBenchmarkResult
}

type ManyRoundReport = {
  protocol: {
    version: string
    roundCount: number
    interactiveRoundCount: number
    sampleCount: number
    warmupCount: number
    hoverEventCount: number
    lifecycleReplacements: number
    mountWidth: number
    mountHeight: number
    sphereSegments: number
    deviceScaleFactor: number
  }
  environment: {
    devicePixelRatio: number
    heapAvailable: boolean
    threeRevision: string
    userAgent: string
    completedAt: string
  }
  static: ScenarioResult[]
  interactive: {
    rounds: InteractiveRound[]
    reclamation: ReclamationSnapshot
    summary: {
      buildMs: NumberStats
      medianFrameMs: NumberStats
      p95FrameMs: NumberStats
      renderCpuMs: NumberStats
      renderCpuP95Ms: NumberStats
      drawCalls: NumberStats
      geometries: NumberStats
      textures: NumberStats
      triangles: NumberStats
      memoryAfterBuild: NumberStats | null
      memoryAfterDestroy: NumberStats | null
      memoryAfter3Seconds: NumberStats | null
      memoryAfter6Seconds: NumberStats | null
      stableDelta3Seconds: NumberStats | null
      stableDelta6Seconds: NumberStats | null
      hoverRaycasts: NumberStats
    }
  }
  lifecycle: LifecycleResult
  realWorld: RealWorldSuiteResult
}

type BenchmarkWindow = Window & {
  __CRYSTAL_TOOLKIT_MANY_ROUND_REPORT__?: ManyRoundReport
  __CRYSTAL_TOOLKIT_MANY_ROUND_MARKDOWN__?: string
}

type BenchmarkScene = SceneJsonObject & {
  name: string
  contents: Array<SceneJsonObject>
}

type PerformanceWithMemory = Performance & {
  memory?: { usedJSHeapSize?: number }
}

const settings = {
  renderer: Renderer.WEBGL,
  background: '#ffffff',
  staticScene: true,
  secondaryObjectView: false,
  maxPixelRatio: 1,
  sphereSegments: 20,
  maxLabelCount: 0,
}

const realCrystalSettings = {
  ...settings,
  extractAxis: true,
  defaultZoom: 0.9,
}

const percentile = (values: number[], ratio: number) => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)]
}

const summarize = (values: number[]): NumberStats => {
  if (values.length === 0) {
    return { n: 0, mean: 0, median: 0, p95: 0, p99: 0, stdev: 0, min: 0, max: 0 }
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return {
    n: values.length,
    mean,
    median: percentile(values, 0.5),
    p95: percentile(values, 0.95),
    p99: percentile(values, 0.99),
    stdev: Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length),
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

const statsFor = <TRound,>(rounds: TRound[], selector: (round: TRound) => number) =>
  summarize(rounds.map(selector))

const statsForMemory = <TRound,>(
  rounds: TRound[],
  selector: (round: TRound) => MemorySample,
) => {
  const values = rounds
    .map(selector)
    .filter((value): value is number => typeof value === 'number')
  return values.length > 0 ? summarize(values) : null
}

const statsForMemoryDelta = <TRound,>(
  rounds: TRound[],
  baseSelector: (round: TRound) => MemorySample,
  valueSelector: (round: TRound) => MemorySample,
) => {
  const values = rounds
    .map((round) => {
      const base = baseSelector(round)
      const value = valueSelector(round)
      return typeof base === 'number' && typeof value === 'number' ? value - base : null
    })
    .filter((value): value is number => typeof value === 'number')
  return values.length > 0 ? summarize(values) : null
}

const memoryTrend = <TRound,>(
  rounds: TRound[],
  selector: (round: TRound) => MemorySample,
) => {
  const values = rounds.map(selector)
  const first = values.find((value): value is number => typeof value === 'number') ?? null
  const last = [...values].reverse().find((value): value is number => typeof value === 'number') ?? null
  const points = values
    .map((value, index) => typeof value === 'number' ? { x: index + 1, y: value } : null)
    .filter((point): point is { x: number; y: number } => point !== null)
  if (points.length < 2) {
    return {
      first,
      last,
      delta: first !== null && last !== null ? last - first : null,
      slopePerRound: null,
    }
  }
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length
  const denominator = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0)
  const numerator = points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0)
  return {
    first,
    last,
    delta: first !== null && last !== null ? last - first : null,
    slopePerRound: denominator === 0 ? null : numerator / denominator,
  }
}

const buildPositionGrid = (atomCount: number): ThreePosition[] => {
  const side = Math.ceil(Math.cbrt(atomCount))
  const positions: ThreePosition[] = []
  for (let index = 0; index < atomCount; index += 1) {
    const x = index % side
    const y = Math.floor(index / side) % side
    const z = Math.floor(index / (side * side))
    positions.push([(x - side / 2) * 1.35, (y - side / 2) * 1.35, (z - side / 2) * 1.35])
  }
  return positions
}

const createSceneData = (atomCount: number, interactive = false): BenchmarkScene => ({
  name: `many-rounds-${atomCount}-${interactive ? 'interactive' : 'static'}`,
  contents: [{
    name: 'atoms',
    contents: [{
      type: 'spheres' as JSON3DObject,
      positions: buildPositionGrid(atomCount),
      color: '#5d8fbe',
      radius: 0.46,
      clickable: interactive,
      tooltip: interactive ? 'Benchmark atom' : undefined,
    }],
  }],
})

const getFixtureOrThrow = (fixtureId: string) => {
  const found = demoFixtures.find((item) => item.id === fixtureId)
  if (!found) {
    throw new Error(`Demo fixture ${fixtureId} not found`)
  }
  return found
}

const prepareIndexedFixtureScene = (fixtureId: string): {
  fixtureId: string
  formula: string
  scene: BenchmarkScene
  siteIndices: number[]
} => {
  const fixture = getFixtureOrThrow(fixtureId)
  const cloned = structuredClone(fixture.payload.scene) as BenchmarkScene
  const siteSet = new Set<number>()
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const record = node as Record<string, unknown>
    if (record.type === 'spheres' && typeof record.tooltip === 'string') {
      const match = record.tooltip.match(/index:(\d+)/)
      if (match) {
        const idx = Number(match[1])
        record._meta = [{ atom_idx: idx }]
        siteSet.add(idx)
      }
    }
    if (Array.isArray(record.contents)) {
      for (const child of record.contents) {
        walk(child)
      }
    }
  }
  walk(cloned)
  return {
    fixtureId: fixture.id,
    formula: fixture.formula,
    scene: cloned,
    siteIndices: [...siteSet].sort((a, b) => a - b),
  }
}

const waitForFrame = () => new Promise<void>((resolve) => {
  let settled = false
  const finish = () => {
    if (settled) return
    settled = true
    resolve()
  }
  const fallback = window.setTimeout(finish, 100)
  requestAnimationFrame(() => {
    window.clearTimeout(fallback)
    finish()
  })
})

const readHeap = (): MemorySample => {
  const used = (performance as PerformanceWithMemory).memory?.usedJSHeapSize
  return typeof used === 'number' ? used : null
}

const waitForMemorySample = async (delayMs: number): Promise<MemorySample> => {
  if (readHeap() === null) return null
  await new Promise<void>((resolve) => setTimeout(resolve, delayMs))
  await waitForFrame()
  return readHeap()
}

const waitForScenarioReclamation = async (
  afterBuild: MemorySample,
  afterDestroy: MemorySample,
): Promise<ReclamationSnapshot> => {
  const after3Seconds = await waitForMemorySample(MEMORY_SHORT_DELAY_MS)
  const after6Seconds = await waitForMemorySample(MEMORY_LONG_DELAY_MS - MEMORY_SHORT_DELAY_MS)
  return {
    afterBuild,
    afterDestroy,
    after3Seconds,
    after6Seconds,
    delta3Seconds:
      typeof afterBuild === 'number' && typeof after3Seconds === 'number'
        ? after3Seconds - afterBuild
        : null,
    delta6Seconds:
      typeof afterBuild === 'number' && typeof after6Seconds === 'number'
        ? after6Seconds - afterBuild
        : null,
  }
}

const createScene = (
  mount: HTMLElement,
  data: BenchmarkScene,
  customSettings: Record<string, unknown> = settings,
  inletSize = 0,
  inletPadding = 0,
) => new Scene(
  data,
  mount,
  customSettings,
  inletSize,
  inletPadding,
  () => undefined,
  () => undefined,
)

const measureScene = async (
  mount: HTMLElement,
  data: BenchmarkScene,
  options: {
    interactive?: boolean
    collectDelayedReclamation?: boolean
    sceneSettings?: Record<string, unknown>
    inletSize?: number
    inletPadding?: number
  } = {},
): Promise<FrameStats | InteractiveRound> => {
  const {
    interactive = false,
    collectDelayedReclamation = false,
    sceneSettings = settings,
    inletSize = 0,
    inletPadding = 0,
  } = options

  const memoryBefore = readHeap()
  const buildStart = performance.now()
  const scene = createScene(mount, data, sceneSettings, inletSize, inletPadding)
  scene.addToScene(data, true)
  const buildMs = performance.now() - buildStart
  const memoryAfterBuild = readHeap()

  await waitForFrame()
  await waitForFrame()
  for (let index = 0; index < WARMUP_COUNT; index += 1) scene.renderScene()

  const samples: number[] = []
  const renderCpuSamples: number[] = []
  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const sampleStart = performance.now()
    const renderStartA = performance.now()
    scene.renderScene()
    renderCpuSamples.push(performance.now() - renderStartA)
    await waitForFrame()
    const renderStartB = performance.now()
    scene.renderScene()
    renderCpuSamples.push(performance.now() - renderStartB)
    await waitForFrame()
    samples.push((performance.now() - sampleStart) / 2)
  }

  let hoverRaycasts = 0
  if (interactive) {
    const before = scene.getHoverPickingPasses()
    const canvas = scene.getRenderer().domElement
    for (let index = 0; index < HOVER_EVENT_COUNT; index += 1) {
      canvas.dispatchEvent(new MouseEvent('mousemove', {
        bubbles: true,
        clientX: 24 + (index % 80),
        clientY: 24,
      }))
    }
    await waitForFrame()
    await waitForFrame()
    hoverRaycasts = scene.getHoverPickingPasses() - before
  }

  const renderer = scene.getRenderer() as THREE.WebGLRenderer
  const meanMs = samples.reduce((sum, value) => sum + value, 0) / samples.length
  const result: FrameStats = {
    buildMs,
    medianMs: percentile(samples, 0.5),
    p95Ms: percentile(samples, 0.95),
    p99Ms: percentile(samples, 0.99),
    meanMs,
    stdevMs: Math.sqrt(samples.reduce((sum, value) => sum + (value - meanMs) ** 2, 0) / samples.length),
    renderCpuMedianMs: percentile(renderCpuSamples, 0.5),
    renderCpuP95Ms: percentile(renderCpuSamples, 0.95),
    drawCalls: renderer.info.render.calls,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    triangles: renderer.info.render.triangles,
    memory: {
      before: memoryBefore,
      afterBuild: memoryAfterBuild,
      afterDestroy: null,
      after3Seconds: null,
      after6Seconds: null,
    },
  }
  scene.onDestroy()
  await waitForFrame()
  result.memory.afterDestroy = readHeap()
  if (collectDelayedReclamation) {
    const reclamation = await waitForScenarioReclamation(
      result.memory.afterBuild,
      result.memory.afterDestroy,
    )
    result.memory.after3Seconds = reclamation.after3Seconds
    result.memory.after6Seconds = reclamation.after6Seconds
  }
  return interactive ? { ...result, hoverRaycasts } : result
}

const buildScenarioReclamation = (rounds: Array<{ memory: FrameStats['memory'] }>): ReclamationSnapshot => {
  const last = rounds.at(-1)?.memory
  const afterBuild = last?.afterBuild ?? null
  const afterDestroy = last?.afterDestroy ?? null
  const after3Seconds = last?.after3Seconds ?? null
  const after6Seconds = last?.after6Seconds ?? null
  return {
    afterBuild,
    afterDestroy,
    after3Seconds,
    after6Seconds,
    delta3Seconds:
      typeof afterBuild === 'number' && typeof after3Seconds === 'number'
        ? after3Seconds - afterBuild
        : null,
    delta6Seconds:
      typeof afterBuild === 'number' && typeof after6Seconds === 'number'
        ? after6Seconds - afterBuild
        : null,
  }
}

const runStaticScenario = async (
  mount: HTMLElement,
  atomCount: number,
  update: (label: string) => void,
): Promise<ScenarioResult> => {
  const data = createSceneData(atomCount)
  const rounds: FrameStats[] = []
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    update(`静态 ${atomCount.toLocaleString()} 原子：${round + 1}/${ROUND_COUNT}`)
    rounds.push(await measureScene(mount, data, {
      collectDelayedReclamation: round === ROUND_COUNT - 1,
    }) as FrameStats)
  }
  return {
    atomCount,
    rounds,
    reclamation: buildScenarioReclamation(rounds),
    summary: {
      buildMs: statsFor(rounds, (round) => round.buildMs),
      medianFrameMs: statsFor(rounds, (round) => round.medianMs),
      p95FrameMs: statsFor(rounds, (round) => round.p95Ms),
      p99FrameMs: statsFor(rounds, (round) => round.p99Ms),
      renderCpuMs: statsFor(rounds, (round) => round.renderCpuMedianMs),
      renderCpuP95Ms: statsFor(rounds, (round) => round.renderCpuP95Ms),
      drawCalls: statsFor(rounds, (round) => round.drawCalls),
      geometries: statsFor(rounds, (round) => round.geometries),
      textures: statsFor(rounds, (round) => round.textures),
      triangles: statsFor(rounds, (round) => round.triangles),
      memoryAfterBuild: statsForMemory(rounds, (round) => round.memory.afterBuild),
      memoryAfterDestroy: statsForMemory(rounds, (round) => round.memory.afterDestroy),
      memoryAfter3Seconds: statsForMemory(rounds, (round) => round.memory.after3Seconds),
      memoryAfter6Seconds: statsForMemory(rounds, (round) => round.memory.after6Seconds),
      stableDelta3Seconds: statsForMemoryDelta(rounds, (round) => round.memory.afterBuild, (round) => round.memory.after3Seconds),
      stableDelta6Seconds: statsForMemoryDelta(rounds, (round) => round.memory.afterBuild, (round) => round.memory.after6Seconds),
    },
  }
}

const runInteractiveScenario = async (mount: HTMLElement, update: (label: string) => void) => {
  const data = createSceneData(1000, true)
  const rounds: InteractiveRound[] = []
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    update(`交互 1,000 原子：${round + 1}/${ROUND_COUNT}`)
    rounds.push(await measureScene(mount, data, {
      interactive: true,
      collectDelayedReclamation: round === ROUND_COUNT - 1,
    }) as InteractiveRound)
  }
  return {
    rounds,
    reclamation: buildScenarioReclamation(rounds),
    summary: {
      buildMs: statsFor(rounds, (round) => round.buildMs),
      medianFrameMs: statsFor(rounds, (round) => round.medianMs),
      p95FrameMs: statsFor(rounds, (round) => round.p95Ms),
      renderCpuMs: statsFor(rounds, (round) => round.renderCpuMedianMs),
      renderCpuP95Ms: statsFor(rounds, (round) => round.renderCpuP95Ms),
      drawCalls: statsFor(rounds, (round) => round.drawCalls),
      geometries: statsFor(rounds, (round) => round.geometries),
      textures: statsFor(rounds, (round) => round.textures),
      triangles: statsFor(rounds, (round) => round.triangles),
      memoryAfterBuild: statsForMemory(rounds, (round) => round.memory.afterBuild),
      memoryAfterDestroy: statsForMemory(rounds, (round) => round.memory.afterDestroy),
      memoryAfter3Seconds: statsForMemory(rounds, (round) => round.memory.after3Seconds),
      memoryAfter6Seconds: statsForMemory(rounds, (round) => round.memory.after6Seconds),
      stableDelta3Seconds: statsForMemoryDelta(rounds, (round) => round.memory.afterBuild, (round) => round.memory.after3Seconds),
      stableDelta6Seconds: statsForMemoryDelta(rounds, (round) => round.memory.afterBuild, (round) => round.memory.after6Seconds),
      hoverRaycasts: statsFor(rounds, (round) => round.hoverRaycasts),
    },
  }
}

const runLifecycleScenario = async (mount: HTMLElement, update: (label: string) => void): Promise<LifecycleResult> => {
  const data = createSceneData(1000)
  const rounds: LifecycleRound[] = []
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    update(`生命周期：${round + 1}/${ROUND_COUNT}`)
    const memoryBefore = readHeap()
    const scene = createScene(mount, data)
    const geometryCounts: number[] = []
    const textureCounts: number[] = []
    for (let replacement = 0; replacement < LIFECYCLE_REPLACEMENTS; replacement += 1) {
      scene.addToScene(data, true)
      scene.renderScene()
      await waitForFrame()
      const renderer = scene.getRenderer() as THREE.WebGLRenderer
      geometryCounts.push(renderer.info.memory.geometries)
      textureCounts.push(renderer.info.memory.textures)
    }
    const memoryAfterBuild = readHeap()
    scene.onDestroy()
    await waitForFrame()
    const memoryAfterDestroy = readHeap()
    let after3Seconds: MemorySample = null
    let after6Seconds: MemorySample = null
    if (round === ROUND_COUNT - 1) {
      const reclamation = await waitForScenarioReclamation(memoryAfterBuild, memoryAfterDestroy)
      after3Seconds = reclamation.after3Seconds
      after6Seconds = reclamation.after6Seconds
    }
    rounds.push({
      geometryCounts,
      textureCounts,
      memory: {
        before: memoryBefore,
        afterBuild: memoryAfterBuild,
        afterDestroy: memoryAfterDestroy,
        after3Seconds,
        after6Seconds,
      },
    })
  }

  const peakGeometry = rounds.map((round) => Math.max(...round.geometryCounts))
  const finalGeometry = rounds.map((round) => round.geometryCounts.at(-1) ?? 0)
  const peakTexture = rounds.map((round) => Math.max(...round.textureCounts))
  const finalTexture = rounds.map((round) => round.textureCounts.at(-1) ?? 0)
  return {
    rounds,
    reclamation: buildScenarioReclamation(rounds),
    peakGeometry: summarize(peakGeometry),
    finalGeometry: summarize(finalGeometry),
    peakTexture: summarize(peakTexture),
    finalTexture: summarize(finalTexture),
    memoryAfterBuild: statsForMemory(rounds, (round) => round.memory.afterBuild),
    memoryAfterDestroy: statsForMemory(rounds, (round) => round.memory.afterDestroy),
    memoryAfter3Seconds: statsForMemory(rounds, (round) => round.memory.after3Seconds),
    memoryAfter6Seconds: statsForMemory(rounds, (round) => round.memory.after6Seconds),
    stableDelta6Seconds: statsForMemoryDelta(rounds, (round) => round.memory.afterBuild, (round) => round.memory.after6Seconds),
    stableHeapTrend: memoryTrend(rounds, (round) => round.memory.afterDestroy),
  }
}

const runRealCrystalScenario = async (
  mount: HTMLElement,
  update: (label: string) => void,
): Promise<RealCrystalBenchmarkResult> => {
  const fixture = getFixtureOrThrow('379864')
  const data = structuredClone(fixture.payload.scene) as BenchmarkScene
  const layers = (data.contents ?? [])
    .map((layer) => layer.name)
    .filter((name): name is string => typeof name === 'string')

  const rounds: FrameStats[] = []
  for (let round = 0; round < ROUND_COUNT; round += 1) {
    update(`真实晶体 ${fixture.formula}：${round + 1}/${ROUND_COUNT}`)
    rounds.push(await measureScene(mount, data, {
      sceneSettings: realCrystalSettings,
      inletSize: 100,
      inletPadding: 10,
    }) as FrameStats)
  }

  update(`真实晶体替换稳定性 ${fixture.formula}：30/30`)
  const replacementScene = createScene(mount, data, realCrystalSettings, 100, 10)
  const geometryCounts: number[] = []
  const textureCounts: number[] = []
  for (let replacement = 0; replacement < LIFECYCLE_REPLACEMENTS; replacement += 1) {
    replacementScene.addToScene(data, true)
    replacementScene.renderScene()
    await waitForFrame()
    const renderer = replacementScene.getRenderer() as THREE.WebGLRenderer
    geometryCounts.push(renderer.info.memory.geometries)
    textureCounts.push(renderer.info.memory.textures)
  }
  replacementScene.onDestroy()
  await waitForFrame()

  return {
    fixtureId: fixture.id,
    formula: fixture.formula,
    layers,
    extractAxis: true,
    rounds,
    summary: {
      buildMs: statsFor(rounds, (round) => round.buildMs),
      medianFrameMs: statsFor(rounds, (round) => round.medianMs),
      p95FrameMs: statsFor(rounds, (round) => round.p95Ms),
      renderCpuMs: statsFor(rounds, (round) => round.renderCpuMedianMs),
      renderCpuP95Ms: statsFor(rounds, (round) => round.renderCpuP95Ms),
      drawCalls: statsFor(rounds, (round) => round.drawCalls),
      geometries: statsFor(rounds, (round) => round.geometries),
      textures: statsFor(rounds, (round) => round.textures),
      triangles: statsFor(rounds, (round) => round.triangles),
    },
    replacementCheck: {
      replacements: LIFECYCLE_REPLACEMENTS,
      peakGeometry: Math.max(...geometryCounts),
      finalGeometry: geometryCounts.at(-1) ?? 0,
      peakTexture: Math.max(...textureCounts),
      finalTexture: textureCounts.at(-1) ?? 0,
    },
  }
}

const runIncrementalSettingsScenario = async (
  mount: HTMLElement,
  update: (label: string) => void,
): Promise<IncrementalSettingsBenchmarkResult> => {
  const fixture = getFixtureOrThrow('379864')
  const data = structuredClone(fixture.payload.scene) as BenchmarkScene
  const scene = createScene(mount, data, realCrystalSettings, 100, 10)
  scene.addToScene(data, true)
  await waitForFrame()
  for (let index = 0; index < WARMUP_COUNT; index += 1) scene.renderScene()

  const renderer = scene.getRenderer() as THREE.WebGLRenderer
  const initialGeometries = renderer.info.memory.geometries
  const initialDrawCalls = renderer.info.render.calls
  const updateSamples: number[] = []
  let rebuiltCount = 0

  for (let round = 0; round < ROUND_COUNT; round += 1) {
    update(`增量设置更新：${round + 1}/${ROUND_COUNT}`)
    const start = performance.now()
    const needsRebuild = scene.updateSettings({
      ...realCrystalSettings,
      background: round % 2 === 0 ? '#f8fafc' : '#ffffff',
      defaultZoom: round % 2 === 0 ? 1.05 : 0.9,
    })
    updateSamples.push(performance.now() - start)
    if (needsRebuild) {
      rebuiltCount += 1
    }
    await waitForFrame()
  }

  const finalGeometries = renderer.info.memory.geometries
  const finalDrawCalls = renderer.info.render.calls
  scene.onDestroy()
  await waitForFrame()

  return {
    fixtureId: fixture.id,
    formula: fixture.formula,
    roundCount: ROUND_COUNT,
    updateMs: summarize(updateSamples),
    rebuiltCount,
    initialGeometries,
    finalGeometries,
    initialDrawCalls,
    finalDrawCalls,
  }
}

const runMultiPointHighlightsScenario = async (
  mount: HTMLElement,
  update: (label: string) => void,
): Promise<MultiPointHighlightsBenchmarkResult> => {
  const prepared = prepareIndexedFixtureScene('8233')
  const highlightedSites = prepared.siteIndices.slice(0, 4)
  const scene = createScene(mount, prepared.scene, realCrystalSettings, 100, 10)
  scene.addToScene(prepared.scene, true)
  await waitForFrame()
  for (let index = 0; index < WARMUP_COUNT; index += 1) scene.renderScene()

  const renderer = scene.getRenderer() as THREE.WebGLRenderer
  const baselineGeometries = renderer.info.memory.geometries
  const baselineDrawCalls = renderer.info.render.calls
  const syncSamples: number[] = []
  const clearSamples: number[] = []
  let peakGeometries = baselineGeometries
  let peakDrawCalls = baselineDrawCalls

  for (let round = 0; round < ROUND_COUNT; round += 1) {
    update(`多点原子高亮：${round + 1}/${ROUND_COUNT}`)
    const syncStart = performance.now()
    scene.setHighlights({
      enabled: true,
      siteIndices: highlightedSites,
      style: {
        haloColor: round % 2 === 0 ? '#2563eb' : '#e11d48',
        haloScale: 1.25,
        haloOpacity: 0.85,
        ringColor: round % 2 === 0 ? '#2563eb' : '#e11d48',
        ringOpacity: 0.8,
      },
    })
    syncSamples.push(performance.now() - syncStart)
    peakGeometries = Math.max(peakGeometries, renderer.info.memory.geometries)
    peakDrawCalls = Math.max(peakDrawCalls, renderer.info.render.calls)
    await waitForFrame()

    const clearStart = performance.now()
    scene.setHighlights(false)
    clearSamples.push(performance.now() - clearStart)
    await waitForFrame()
  }

  const finalGeometries = renderer.info.memory.geometries
  const finalDrawCalls = renderer.info.render.calls
  scene.onDestroy()
  await waitForFrame()

  return {
    fixtureId: prepared.fixtureId,
    formula: prepared.formula,
    roundCount: ROUND_COUNT,
    highlightedSites,
    syncMs: summarize(syncSamples),
    clearMs: summarize(clearSamples),
    baselineGeometries,
    peakGeometries,
    finalGeometries,
    baselineDrawCalls,
    peakDrawCalls,
    finalDrawCalls,
  }
}

const formatNumber = (value: number) => value.toFixed(2)
const formatMiB = (value: MemorySample) => value === null ? 'n/a' : `${(value / 1024 / 1024).toFixed(1)} MiB`
const formatMemoryStats = (value: NumberStats | null) =>
  value ? `${formatMiB(value.median)} / ${formatMiB(value.p95)}` : 'n/a'

const reportToMarkdown = (report: ManyRoundReport) => {
  const lines = [
    '# Crystal Toolkit 多轮性能基准报告',
    '',
    `- 完成时间：${report.environment.completedAt}`,
    `- Three.js 版本：r${report.environment.threeRevision}`,
    `- DPR：${report.environment.devicePixelRatio}`,
    `- JS Heap 可用：${report.environment.heapAvailable ? '是' : '否'}`,
    `- 协议：${report.protocol.version}（${report.protocol.roundCount} 轮；每轮 ${report.protocol.warmupCount} 帧预热、${report.protocol.sampleCount} 个双帧样本 + 同步渲染 CPU 提交耗时；每场景末轮销毁后静默观察 3 秒 / 6 秒，不注入人工压力缓冲污染跨轮堆内存）`,
    '',
    '## 静态场景（v2 合成基准）',
    '',
    '| 原子数 | 构建耗时中位数 / P95 | 渲染 CPU 提交中位数 / P95 | 帧间隔中位数 / P95 | draw calls | geometry | triangles |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.static.map((scenario) => `| ${scenario.atomCount.toLocaleString()} | ${formatNumber(scenario.summary.buildMs.median)} / ${formatNumber(scenario.summary.buildMs.p95)} ms | ${formatNumber(scenario.summary.renderCpuMs.median)} / ${formatNumber(scenario.summary.renderCpuMs.p95)} ms | ${formatNumber(scenario.summary.medianFrameMs.median)} / ${formatNumber(scenario.summary.medianFrameMs.p95)} ms | ${formatNumber(scenario.summary.drawCalls.median)} | ${formatNumber(scenario.summary.geometries.median)} | ${scenario.summary.triangles.median.toFixed(0)} |`),
    '',
    '## 交互场景（v2 合成基准）',
    '',
    `- 构建耗时中位数 / P95：${formatNumber(report.interactive.summary.buildMs.median)} / ${formatNumber(report.interactive.summary.buildMs.p95)} ms`,
    `- 渲染 CPU 提交中位数 / P95：${formatNumber(report.interactive.summary.renderCpuMs.median)} / ${formatNumber(report.interactive.summary.renderCpuMs.p95)} ms`,
    `- 帧间隔中位数 / P95：${formatNumber(report.interactive.summary.medianFrameMs.median)} / ${formatNumber(report.interactive.summary.medianFrameMs.p95)} ms`,
    `- hover raycast 中位数 / P95：${formatNumber(report.interactive.summary.hoverRaycasts.median)} / ${formatNumber(report.interactive.summary.hoverRaycasts.p95)}（240 次连续 mousemove）`,
    `- draw calls / geometry：${formatNumber(report.interactive.summary.drawCalls.median)} / ${formatNumber(report.interactive.summary.geometries.median)}`,
    '',
    '## 真实晶体与高频交互扩展基准',
    '',
    '| 场景 | 关键耗时（中位数 / P95） | 渲染资源 / 稳定性 |',
    '| --- | ---: | --- |',
    `| 真实多图层晶体 ${report.realWorld.realCrystal.formula}（${report.realWorld.realCrystal.layers.join('/')} + inset 轴） | 构建 ${formatNumber(report.realWorld.realCrystal.summary.buildMs.median)} / ${formatNumber(report.realWorld.realCrystal.summary.buildMs.p95)} ms；渲染 CPU ${formatNumber(report.realWorld.realCrystal.summary.renderCpuMs.median)} / ${formatNumber(report.realWorld.realCrystal.summary.renderCpuMs.p95)} ms | draw calls ${formatNumber(report.realWorld.realCrystal.summary.drawCalls.median)}，geometry ${formatNumber(report.realWorld.realCrystal.summary.geometries.median)}；30 次替换后 geometry 峰值/最终 ${report.realWorld.realCrystal.replacementCheck.peakGeometry} / ${report.realWorld.realCrystal.replacementCheck.finalGeometry} |`,
    `| 增量设置更新 updateSettings（background + defaultZoom × 30 轮） | ${formatNumber(report.realWorld.incrementalSettings.updateMs.median)} / ${formatNumber(report.realWorld.incrementalSettings.updateMs.p95)} ms | 重建次数 ${report.realWorld.incrementalSettings.rebuiltCount}；geometry ${report.realWorld.incrementalSettings.initialGeometries} → ${report.realWorld.incrementalSettings.finalGeometries} |`,
    `| 多点原子高亮 setHighlights（${report.realWorld.multiPointHighlights.formula} 4 位点开启/清除 × 30 轮） | 开启 ${formatNumber(report.realWorld.multiPointHighlights.syncMs.median)} / ${formatNumber(report.realWorld.multiPointHighlights.syncMs.p95)} ms；清除 ${formatNumber(report.realWorld.multiPointHighlights.clearMs.median)} / ${formatNumber(report.realWorld.multiPointHighlights.clearMs.p95)} ms | geometry 基线/峰值/清除后 ${report.realWorld.multiPointHighlights.baselineGeometries} / ${report.realWorld.multiPointHighlights.peakGeometries} / ${report.realWorld.multiPointHighlights.finalGeometries} |`,
    '',
    '## JS Heap（MiB）',
    '',
    '| 场景 | 构建后（30 轮中位数 / P95） | 销毁后一帧（30 轮中位数 / P95） | 末轮销毁 3 秒后 | 末轮销毁 6 秒后 | 末轮 6 秒相对构建差值 |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...report.static.map((scenario) => `| ${scenario.atomCount.toLocaleString()} 原子静态 | ${formatMemoryStats(scenario.summary.memoryAfterBuild)} | ${formatMemoryStats(scenario.summary.memoryAfterDestroy)} | ${formatMiB(scenario.reclamation.after3Seconds)} | ${formatMiB(scenario.reclamation.after6Seconds)} | ${formatMiB(scenario.reclamation.delta6Seconds)} |`),
    `| 1,000 原子交互 | ${formatMemoryStats(report.interactive.summary.memoryAfterBuild)} | ${formatMemoryStats(report.interactive.summary.memoryAfterDestroy)} | ${formatMiB(report.interactive.reclamation.after3Seconds)} | ${formatMiB(report.interactive.reclamation.after6Seconds)} | ${formatMiB(report.interactive.reclamation.delta6Seconds)} |`,
    '',
    '## 生命周期（30 轮 × 30 次同名场景替换）',
    '',
    `- geometry 峰值中位数 / P95：${formatNumber(report.lifecycle.peakGeometry.median)} / ${formatNumber(report.lifecycle.peakGeometry.p95)}`,
    `- geometry 最终值中位数 / P95：${formatNumber(report.lifecycle.finalGeometry.median)} / ${formatNumber(report.lifecycle.finalGeometry.p95)}`,
    `- texture 峰值中位数 / P95：${formatNumber(report.lifecycle.peakTexture.median)} / ${formatNumber(report.lifecycle.peakTexture.p95)}`,
    `- 生命周期销毁后一帧 JS Heap 30 轮趋势（首轮 / 末轮 / 总差值 / 每轮线性斜率）：${formatMiB(report.lifecycle.stableHeapTrend.first)} / ${formatMiB(report.lifecycle.stableHeapTrend.last)} / ${formatMiB(report.lifecycle.stableHeapTrend.delta)} / ${formatMiB(report.lifecycle.stableHeapTrend.slopePerRound)}`,
    `- 末轮销毁后 3 秒 / 6 秒 JS Heap：${formatMiB(report.lifecycle.reclamation.after3Seconds)} / ${formatMiB(report.lifecycle.reclamation.after6Seconds)}`,
    '',
    '说明：帧间隔受浏览器 VSync 节拍约束（如 60Hz/120Hz 下界），渲染 CPU 提交耗时用于观察不含 VSync 等待的主线程 `renderScene()` 开销；JS Heap 受 V8 GC 调度与页面基线影响，不能替代 Chrome Heap Snapshot；`renderer.info.memory` 仅代表 Three.js 可观测 geometry/texture 计数。',
    '',
  ]
  return lines.join('\n')
}

const meta = {
  title: 'Crystal Toolkit Viewer/Performance Benchmarks',
  parameters: { controls: { disable: true } },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const ManyRoundProtocol: Story = {
  render: () => <ManyRoundBenchmark />,
}

function ManyRoundBenchmark() {
  const mountRef = useRef<HTMLDivElement>(null)
  const runningRef = useRef(false)
  const [status, setStatus] = useState('未运行')
  const [report, setReport] = useState<ManyRoundReport | null>(null)

  const run = useCallback(async () => {
    const mount = mountRef.current
    if (!mount || runningRef.current) return
    runningRef.current = true
    setReport(null)
    setStatus('准备运行')
    const update = (label: string) => setStatus(label)
    try {
      const staticResults: ScenarioResult[] = []
      for (const atomCount of ATOM_COUNTS) {
        staticResults.push(await runStaticScenario(mount, atomCount, update))
      }
      const interactive = await runInteractiveScenario(mount, update)
      const lifecycle = await runLifecycleScenario(mount, update)
      const realCrystal = await runRealCrystalScenario(mount, update)
      const incrementalSettings = await runIncrementalSettingsScenario(mount, update)
      const multiPointHighlights = await runMultiPointHighlightsScenario(mount, update)

      const nextReport: ManyRoundReport = {
        protocol: {
          version: 'crystal-viewer-benchmark-v2',
          roundCount: ROUND_COUNT,
          interactiveRoundCount: ROUND_COUNT,
          sampleCount: SAMPLE_COUNT,
          warmupCount: WARMUP_COUNT,
          hoverEventCount: HOVER_EVENT_COUNT,
          lifecycleReplacements: LIFECYCLE_REPLACEMENTS,
          mountWidth: BENCHMARK_MOUNT_WIDTH,
          mountHeight: BENCHMARK_MOUNT_HEIGHT,
          sphereSegments: settings.sphereSegments,
          deviceScaleFactor: window.devicePixelRatio,
        },
        environment: {
          devicePixelRatio: window.devicePixelRatio,
          heapAvailable: readHeap() !== null,
          threeRevision: THREE.REVISION,
          userAgent: navigator.userAgent,
          completedAt: new Date().toISOString(),
        },
        static: staticResults,
        interactive,
        lifecycle,
        realWorld: {
          realCrystal,
          incrementalSettings,
          multiPointHighlights,
        },
      }
      const benchmarkWindow = window as BenchmarkWindow
      benchmarkWindow.__CRYSTAL_TOOLKIT_MANY_ROUND_REPORT__ = nextReport
      benchmarkWindow.__CRYSTAL_TOOLKIT_MANY_ROUND_MARKDOWN__ = reportToMarkdown(nextReport)
      setReport(nextReport)
      setStatus('已完成')
    } catch (error) {
      setStatus(`运行失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      runningRef.current = false
    }
  }, [])

  const downloadReportJSON = () => report && downloadJSON(report, 'crystal-toolkit-many-round-report')
  const downloadReportMarkdown = () => report && downloadBlob(
    new Blob([reportToMarkdown(report)], { type: 'text/markdown;charset=utf-8' }),
    'crystal-toolkit-many-round-report.md',
  )

  return (
    <div className="mcv-story-page">
      <div className="mcv-story-shell">
        <header className="mcv-story-hero">
          <h1 className="mcv-story-title">30 轮自动性能基准</h1>
          <p className="mcv-story-subtitle">
            一键执行 1,000 / 5,000 / 10,000 原子静态渲染、交互悬停、30×30 生命周期替换，以及真实晶体、增量设置更新和多点原子高亮基准。
          </p>
        </header>
        <section className="mcv-story-card mcv-many-benchmark-panel">
          <div className="mcv-many-benchmark-toolbar">
            <div>
              <strong>{status}</strong>
              <span>每次完整运行约需 1～2 分钟，请不要在运行中刷新页面。</span>
            </div>
            <div className="mcv-many-benchmark-actions">
              <button type="button" className="mcv-benchmark-run" onClick={run} disabled={runningRef.current}>
                {status === '已完成' ? '重新运行完整基准' : '运行完整基准'}
              </button>
              <button type="button" onClick={downloadReportJSON} disabled={!report}>导出 JSON</button>
              <button type="button" onClick={downloadReportMarkdown} disabled={!report}>导出 Markdown</button>
            </div>
          </div>
          <p className="mcv-benchmark-note">
            保留 crystal-viewer-benchmark-v2 协议用于跨版本 A/B 对照，并补充主线程 renderScene CPU 提交耗时与真实晶体 / updateSettings / highlights 场景。
          </p>
          {report && <ManyRoundResult report={report} />}
        </section>
        <div ref={mountRef} className="mcv-many-benchmark-mount" aria-hidden="true" />
      </div>
    </div>
  )
}

function ManyRoundResult({ report }: { report: ManyRoundReport }) {
  return (
    <div className="mcv-many-benchmark-results">
      <h2 className="mcv-story-card-title">汇总结果（Three.js r{report.environment.threeRevision}）</h2>
      <p className="mcv-benchmark-note">
        表格格式为“30 轮结果的中位数 / P95”；帧间隔受 VSync 约束，渲染 CPU 提交耗时直接反映主线程 renderScene() 开销。
      </p>
      <div className="mcv-many-benchmark-table-wrap">
        <table className="mcv-many-benchmark-table">
          <thead>
            <tr>
              <th>场景</th>
              <th>构建耗时</th>
              <th>渲染 CPU 提交</th>
              <th>帧间隔中位数</th>
              <th>draw calls</th>
              <th>geometry</th>
            </tr>
          </thead>
          <tbody>
            {report.static.map((scenario) => (
              <tr key={scenario.atomCount}>
                <th>{scenario.atomCount.toLocaleString()} 原子静态</th>
                <td>{scenario.summary.buildMs.median.toFixed(2)} / {scenario.summary.buildMs.p95.toFixed(2)} ms</td>
                <td>{scenario.summary.renderCpuMs.median.toFixed(2)} / {scenario.summary.renderCpuMs.p95.toFixed(2)} ms</td>
                <td>{scenario.summary.medianFrameMs.median.toFixed(2)} / {scenario.summary.medianFrameMs.p95.toFixed(2)} ms</td>
                <td>{scenario.summary.drawCalls.median.toFixed(0)}</td>
                <td>{scenario.summary.geometries.median.toFixed(0)}</td>
              </tr>
            ))}
            <tr>
              <th>交互 1,000 原子</th>
              <td>{report.interactive.summary.buildMs.median.toFixed(2)} / {report.interactive.summary.buildMs.p95.toFixed(2)} ms</td>
              <td>{report.interactive.summary.renderCpuMs.median.toFixed(2)} / {report.interactive.summary.renderCpuMs.p95.toFixed(2)} ms</td>
              <td>{report.interactive.summary.medianFrameMs.median.toFixed(2)} / {report.interactive.summary.medianFrameMs.p95.toFixed(2)} ms</td>
              <td>{report.interactive.summary.drawCalls.median.toFixed(0)}</td>
              <td>{report.interactive.summary.geometries.median.toFixed(0)}</td>
            </tr>
            <tr>
              <th>真实晶体 {report.realWorld.realCrystal.formula}</th>
              <td>{report.realWorld.realCrystal.summary.buildMs.median.toFixed(2)} / {report.realWorld.realCrystal.summary.buildMs.p95.toFixed(2)} ms</td>
              <td>{report.realWorld.realCrystal.summary.renderCpuMs.median.toFixed(2)} / {report.realWorld.realCrystal.summary.renderCpuMs.p95.toFixed(2)} ms</td>
              <td>{report.realWorld.realCrystal.summary.medianFrameMs.median.toFixed(2)} / {report.realWorld.realCrystal.summary.medianFrameMs.p95.toFixed(2)} ms</td>
              <td>{report.realWorld.realCrystal.summary.drawCalls.median.toFixed(0)}</td>
              <td>{report.realWorld.realCrystal.summary.geometries.median.toFixed(0)}</td>
            </tr>
            <tr>
              <th>增量 updateSettings</th>
              <td>{report.realWorld.incrementalSettings.updateMs.median.toFixed(2)} / {report.realWorld.incrementalSettings.updateMs.p95.toFixed(2)} ms</td>
              <td>重建 {report.realWorld.incrementalSettings.rebuiltCount} 次</td>
              <td>—</td>
              <td>{report.realWorld.incrementalSettings.finalDrawCalls}</td>
              <td>{report.realWorld.incrementalSettings.initialGeometries} → {report.realWorld.incrementalSettings.finalGeometries}</td>
            </tr>
            <tr>
              <th>多点高亮 setHighlights</th>
              <td>开启 {report.realWorld.multiPointHighlights.syncMs.median.toFixed(2)} / {report.realWorld.multiPointHighlights.syncMs.p95.toFixed(2)} ms</td>
              <td>清除 {report.realWorld.multiPointHighlights.clearMs.median.toFixed(2)} / {report.realWorld.multiPointHighlights.clearMs.p95.toFixed(2)} ms</td>
              <td>—</td>
              <td>{report.realWorld.multiPointHighlights.peakDrawCalls} → {report.realWorld.multiPointHighlights.finalDrawCalls}</td>
              <td>{report.realWorld.multiPointHighlights.baselineGeometries} / {report.realWorld.multiPointHighlights.peakGeometries} / {report.realWorld.multiPointHighlights.finalGeometries}</td>
            </tr>
            <tr>
              <th>生命周期（30×30）</th>
              <td>峰/终 geometry：{report.lifecycle.peakGeometry.median.toFixed(0)} / {report.lifecycle.finalGeometry.median.toFixed(0)}</td>
              <td>texture：{report.lifecycle.finalTexture.median.toFixed(0)}</td>
              <td>Heap 斜率：{formatMiB(report.lifecycle.stableHeapTrend.slopePerRound)}/轮</td>
              <td>销毁后：{formatMemoryStats(report.lifecycle.memoryAfterDestroy)}</td>
              <td>6 秒后：{formatMiB(report.lifecycle.reclamation.after6Seconds)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
