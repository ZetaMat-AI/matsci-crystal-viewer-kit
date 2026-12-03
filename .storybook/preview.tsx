import type { Preview } from '@storybook/react-vite'
import { StoryLocaleProvider, type StoryLocale } from '../src/stories/storyI18n'
import '../src/styles/index.css'

const preview: Preview = {
  globalTypes: {
    locale: {
      name: 'Language',
      description: 'Switch Storybook UI and viewer control language (EN / 中文)',
      toolbar: {
        icon: 'globe',
        items: [
          { value: 'en', right: 'EN', title: 'English' },
          { value: 'zh-CN', right: '中文', title: '简体中文' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    locale: 'en',
  },
  decorators: [
    (Story, context) => {
      const locale: StoryLocale = context.globals.locale === 'zh-CN' ? 'zh-CN' : 'en'
      return (
        <StoryLocaleProvider initialLocale={locale}>
          <Story />
        </StoryLocaleProvider>
      )
    },
  ],
  parameters: {
    layout: 'fullscreen',
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    options: {
      storySort: {
        order: [
          'Overview',
          ['Interactive Playground'],
          'Features',
          [
            'Multi-Point Highlights',
            'Synchronized Multi-Viewer Camera',
            'Animations & Phonons',
            'Custom Panels & Theming',
          ],
          'Gallery',
          ['Real Crystal Structures', 'Primitives & Surfaces'],
          'Crystal Toolkit Viewer',
        ],
      },
    },
  },
}

export default preview
