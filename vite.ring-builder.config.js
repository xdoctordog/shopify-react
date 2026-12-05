import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  publicDir: false,

  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },

  build: {
    assetsInlineLimit: 0,
    outDir: 'extensions/ring-builder/assets',
    emptyOutDir: false,
    minify: 'esbuild',
    sourcemap: false,

    lib: {
      entry: resolve(import.meta.dirname, 'src/ring-builder/index.jsx'),
      name: 'RingBuilderApp',
      fileName: () => 'ring-builder.js',
      formats: ['iife'],
    },
  },
});
