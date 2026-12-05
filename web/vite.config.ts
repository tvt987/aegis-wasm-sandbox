import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Rule 5: Normalize Windows path separators before matching chunk boundaries
          const normalized = id.split('\\').join('/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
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
