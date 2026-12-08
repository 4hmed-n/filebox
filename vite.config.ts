import { defineConfig } from 'vite';

// `base: './'` keeps every emitted URL relative so the built site works from a
// GitHub Pages sub-path (https://<user>.github.io/<repo>/) as well as from a
// domain root.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: true,
    emptyOutDir: true,
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
