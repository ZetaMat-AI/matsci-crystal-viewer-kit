import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  plugins: [react()],
  pack: {
    entry: {
      index: 'src/index.ts',
      viewer: 'src/viewer.ts',
      animation: 'src/animation.ts',
      scene: 'src/scene.ts',
    },
    format: ['esm'],
    dts: true,
    sourcemap: false,
    clean: true,
    outDir: 'dist',
    fixedExtension: false,
    platform: 'browser',
    target: 'es2022',
    deps: {
      neverBundle: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        /^three(\/.*)?$/,
        '@base-ui/react',
        'clsx',
        'use-resize-observer',
      ],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
});
