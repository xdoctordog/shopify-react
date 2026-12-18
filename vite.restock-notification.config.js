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
    outDir: 'extensions/ring-builder/assets',
    emptyOutDir: false,
    assetsInlineLimit: 0,
    minify: 'esbuild',
    sourcemap: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/restock-notification/main.tsx'),
      name: 'RestockNotificationApp',
      fileName: () => 'restock-notification.js',
      formats: ['iife'],
    },
    rollupOptions: {
      output: {
        assetFileNames: (info) => {
          if (info.name?.endsWith('.css')) return 'restock-notification.css';
          return info.name ?? '[name][extname]';
        },
      },
    },
  },
});
