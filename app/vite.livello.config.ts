import { defineConfig } from 'vite';

// Seconda pagina: il livello 1 giocabile. Esce in ../../livello-1 (cioè livello-1/ in cima al repository),
// che GitHub Pages pubblica: https://leoleonardi22.github.io/dinocorngame/livello-1/
// I modelli GLB stanno in app/public/modelli/ e vengono copiati accanto.
export default defineConfig({
  root: 'livello-1',
  publicDir: '../public',
  base: './',
  build: {
    chunkSizeWarningLimit: 1200, // Three.js con WebGPU, come la prova eserciti
    outDir: '../../livello-1',
    emptyOutDir: true,
    target: 'es2022',
  },
});
