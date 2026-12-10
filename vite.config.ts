import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GROVE_PORT = where the API is · VITE_PORT = where Vite listens · VITE_CACHE_DIR = its cache
// (set all three to run a second copy beside the usual one).
const target = `http://localhost:${process.env.GROVE_PORT ?? 4747}`;
export default defineConfig({
  root: 'web',
  plugins: [react()],
  cacheDir: process.env.VITE_CACHE_DIR || undefined,
  build: { outDir: '../dist/web', emptyOutDir: true },
  server: {
    port: Number(process.env.VITE_PORT ?? 5173),
    strictPort: true,
    proxy: { '/api': target, '/lti': target, '/lms': target, '/agent': target },
  },
  test: { root: '.', include: ['shared/**/*.test.ts', 'server/**/*.test.ts', 'web/src/**/*.test.ts'] },
} as any);
