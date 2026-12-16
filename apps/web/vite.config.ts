import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.WEB_BASE ?? '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@subbook/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
      '@subbook/i18n': fileURLToPath(new URL('../../packages/i18n/src/index.ts', import.meta.url)),
      '@subbook/importers': fileURLToPath(new URL('../../packages/importers/src/index.ts', import.meta.url))
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8787'
    }
  }
});
