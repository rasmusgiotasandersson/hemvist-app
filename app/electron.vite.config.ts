// Builds the main process, the preload script and the pages (home and project) into out/.
import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // The entry loads the rest of the main process as a chunk beside it, so paths relative to its folder stay the same.
  main: { build: { rollupOptions: { input: { index: resolve('src/main/index.ts'), host: resolve('src/main/host.ts') }, output: { chunkFileNames: '[name].js' } } } },
  preload: { build: { rollupOptions: { input: { index: resolve('src/preload/index.ts') }, output: { format: 'cjs', entryFileNames: '[name].js' } } } },
  renderer: {
    root: resolve('src/renderer'),
    plugins: [react()],
    build: { rollupOptions: { input: { home: resolve('src/renderer/home.html'), project: resolve('src/renderer/project.html') } } },
  },
});
