/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // TD-3 (#87): the API response types and samples shared with the server.
      // Keep the paths entry in tsconfig.json in step with this alias.
      '@contracts': fileURLToPath(new URL('../server/src/contracts', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // During development, forward /api calls to the Express server so the
    // browser sees one origin (the same as production, where Express serves the app).
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
