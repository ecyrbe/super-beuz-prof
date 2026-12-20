import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // Keep rasterized .px binaries as separate files instead of inlining them.
    assetsInlineLimit: 0,
  },
});
