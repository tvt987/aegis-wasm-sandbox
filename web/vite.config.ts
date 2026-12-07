import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    modulePreload: {
      polyfill: true,
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (dep) =>
            !dep.includes('ProjectDocsDrawer') &&
            !dep.includes('workbench-deep') &&
            !dep.includes('graphics-aaa') &&
            !dep.includes('postprocessing') &&
            !dep.includes('three-postprocessing'),
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Rule 5: Normalize Windows path separators before matching chunk boundaries
          const normalized = id.split('\\').join('/');
          if (
            normalized.includes('vite/preload-helper') ||
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            normalized.includes('/three/examples/jsm/postprocessing/') ||
            normalized.includes('/three/examples/jsm/shaders/')
          ) {
            return 'three-postprocessing';
          }
          if (
            normalized.includes('/src/engine/') ||
            normalized.includes('/src/engines/') ||
            normalized.includes('/src/i18n/')
          ) {
            return 'engine-core';
          }
          if (
            normalized.includes('/node_modules/three/') ||
            normalized.includes('/src/graphics/') ||
            normalized.includes('/src/components/HypervisorStage')
          ) {
            return 'graphics-aaa';
          }
          if (normalized.includes('/src/components/WorkbenchDeep')) {
            return 'workbench-deep';
          }
          return undefined;
        },
      },
    },
  },
});
