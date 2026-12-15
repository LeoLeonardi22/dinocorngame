import { defineConfig, type Plugin } from 'vite';

// Seconda pagina: il livello 1 giocabile. Esce in ../../livello-1 (cioè livello-1/ in cima al repository),
// che GitHub Pages pubblica: https://leoleonardi22.github.io/dinocorngame/livello-1/
// I modelli GLB stanno in app/public/modelli/ e vengono copiati accanto.

// Versione della build (data e ora in UTC): si vede piccola a schermo e sta anche in versione.json.
// GitHub Pages fa tenere al browser la pagina per 10 minuti: all'avvio il gioco legge versione.json senza cache e,
// se è più nuova, ricarica da solo. Così dopo un'unione si vede subito l'ultima build.
const VERSIONE = new Date().toISOString().slice(5, 16).replace('T', ' ');

const scriviVersione = (): Plugin => ({
  name: 'versione',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'versione.json', source: JSON.stringify({ versione: VERSIONE }) });
  },
});

export default defineConfig({
  root: 'livello-1',
  publicDir: '../public',
  base: './',
  define: { __VERSIONE__: JSON.stringify(VERSIONE) },
  plugins: [scriviVersione()],
  build: {
    chunkSizeWarningLimit: 1200, // Three.js con WebGPU, come la prova eserciti
    outDir: '../../livello-1',
    emptyOutDir: true,
    target: 'es2022',
  },
});
