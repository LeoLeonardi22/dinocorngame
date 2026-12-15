import { defineConfig } from 'vite';

// La build finisce in ../prova-eserciti, una cartella che GitHub Pages pubblica così com'è
// accanto al prototipo v1: https://leoleonardi22.github.io/dinocorngame/prova-eserciti/
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1200, // Three.js con WebGPU pesa circa 830 kB (225 kB compressi): accettato per la prova
    outDir: '../prova-eserciti',
    emptyOutDir: true,
    target: 'es2022',
  },
});
