import type { StorybookConfig } from '@storybook/react-vite';

const excludeBenchmarks = process.env.STORYBOOK_EXCLUDE_BENCHMARKS === '1';

const config: StorybookConfig = {
  stories: excludeBenchmarks
    ? ['../src/stories/!(CrystalToolkit*Benchmark*).stories.@(ts|tsx)']
    : ['../src/**/*.stories.@(ts|tsx)'],
  addons: [],
  framework: '@storybook/react-vite',
};

export default config;
