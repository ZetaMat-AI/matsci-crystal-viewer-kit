import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  DEFAULT_CRYSTAL_TOOLKIT_SCENE_TEXTS,
  type CrystalToolkitSceneTexts,
} from '../components/crystal-toolkit/sceneControlTexts'

export type StoryLocale = 'en' | 'zh-CN'

export interface BilingualText {
  en: string
  'zh-CN': string
}

interface StoryLocaleContextValue {
  locale: StoryLocale
  setLocale: (next: StoryLocale) => void
  t: (text: BilingualText) => string
}

const ZH_CN_SCENE_CONTROL_TEXTS: CrystalToolkitSceneTexts = {
  enterFullScreen: '全屏查看',
  exitFullScreen: '退出全屏',
  showSettings: '显示设置',
  hideSettings: '隐藏设置',
  measure: '测量键长与键角',
  exitMeasure: '退出测量模式',
  measureDistance: '键长',
  measureAngle: '键角',
  measureDihedral: '二面角',
  measureKeepMultiple: '保留多组',
  measureClear: '清空',
  measureHintDistance: '点选 2 个原子测量键长',
  measureHintAngle: '依次点选 3 个原子 (A–B–C) 测量键角',
  measureHintDihedral: '依次点选 4 个原子 (A–B–C–D) 测量二面角',
  returnToOriginalPosition: '重置视角',
  downloadVisualizationAs: '下载可视化图像',
  exportAs: '导出为',
  moreActions: '更多操作',
  screenshotPng: '截图 (PNG)',
  modelGltf: '3D 模型 (GLTF)',
  modelGlb: '3D 模型 (GLB)',
  augmentedRealityIosOnly: '增强现实 (仅限 iOS 设备)',
}

const StoryLocaleContext = createContext<StoryLocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (text) => text.en,
})

export function StoryLocaleProvider({
  initialLocale = 'en',
  onLocaleChange,
  children,
}: {
  initialLocale?: StoryLocale
  onLocaleChange?: (next: StoryLocale) => void
  children: React.ReactNode
}) {
  const [locale, setLocaleState] = useState<StoryLocale>(initialLocale)

  useEffect(() => {
    setLocaleState(initialLocale)
  }, [initialLocale])

  const setLocale = (next: StoryLocale) => {
    setLocaleState(next)
    onLocaleChange?.(next)
  }

  const t = (text: BilingualText) => text[locale]

  return (
    <StoryLocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </StoryLocaleContext.Provider>
  )
}

export function useStoryLocale() {
  return useContext(StoryLocaleContext)
}

export function getSceneControlTexts(locale: StoryLocale): CrystalToolkitSceneTexts {
  return locale === 'zh-CN' ? ZH_CN_SCENE_CONTROL_TEXTS : DEFAULT_CRYSTAL_TOOLKIT_SCENE_TEXTS
}
