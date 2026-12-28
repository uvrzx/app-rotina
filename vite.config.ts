import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Versão web (Vercel). O programa desktop usa electron.vite.config.ts com a mesma pasta src/renderer.
export default defineConfig({
  root: 'src/renderer',
  base: './',
  plugins: [react()],
  build: { outDir: '../../dist-web', emptyOutDir: true },
  test: { root: '.', include: ['tests/unit/**/*.test.ts'], setupFiles: ['tests/unit/setup.ts'] },
});
