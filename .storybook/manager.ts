import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming/create';

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'MatSci Crystal Viewer',
    brandUrl: 'https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit',
    brandTarget: '_blank',
  }),
});
