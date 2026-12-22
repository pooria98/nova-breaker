// Builds the whole game (code, Phaser, font) into ONE self-contained index.html.
// Usage: npm run build:single  ->  dist-single/index.html
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
    outDir: 'dist-single',
    chunkSizeWarningLimit: 5000
  }
});
