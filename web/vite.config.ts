import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/aegis-wasm-sandbox/',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('/src/engine/')) {
            return 'aegis-engine';
          }
          if (id.includes('/src/i18n/')) {
            return 'aegis-i18n';
          }
          return undefined;
        },
      },
    },
  },
});
