// Prova tecnica degli eserciti (fase 2 del piano, docs/piano/ROADMAP.md).
// Domanda: quante creature regge il browser del telefono restando sopra le soglie di docs/tecnica/PRESTAZIONI.md?
//
// Parametri nell'indirizzo:  ?n=2000  guardie di partenza · &auto=1 parte da sola la prova automatica · &orbita=0 telecamera ferma

import '../stile.css';
import { Esercito, TUNE, aggiornaFamiglia, aggiornaGuardie, raggioPartenza } from '../nucleo/esercito';
import { Misure, QUOTA_MINIMA } from '../nucleo/misure';
import { Scena } from '../scena/scena';

const MAX_GUARDIE = 40000;
const MAX_FAMIGLIA = Math.ceil(MAX_GUARDIE * TUNE.quotaFamiglia);
/** Gradini della prova automatica (numero di guardie; la famiglia è un quarto in più). */
const GRADINI = [250, 500, 1000, 2000, 3000, 5000, 8000, 12000, 20000, 30000, 40000];
/** Secondi di assestamento e di misura per ogni gradino. */
const ASSESTAMENTO_S = 1.5;
const MISURA_S = 4;

const parametri = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const guardie = new Esercito(MAX_GUARDIE);
const famiglia = new Esercito(MAX_FAMIGLIA);
const misure = new Misure(240);

function popola(nGuardie: number): void {
  guardie.imposta(nGuardie, TUNE.raggioPartenzaMin, raggioPartenza(nGuardie), 1);
  famiglia.imposta(Math.round(nGuardie * TUNE.quotaFamiglia), 6, TUNE.raggioAssedio - 2, 2);
  misure.azzera();
}

const totale = () => guardie.count + famiglia.count + 1;

// --- prova automatica: sale di gradino finché le soglie reggono ---
type StatoAuto = { gradino: number; tempo: number; superato: number; finita: boolean } | null;
let auto: StatoAuto = null;

function avviaAuto(): void {
  auto = { gradino: 0, tempo: 0, superato: 0, finita: false };
  popola(GRADINI[0]);
  $('esito').textContent = 'Prova in corso: non toccare il telefono…';
}

function passoAuto(dt: number): void {
  if (!auto || auto.finita) return;
  auto.tempo += dt;
  if (auto.tempo < ASSESTAMENTO_S) {
    misure.azzera();
    return;
  }
  if (auto.tempo < ASSESTAMENTO_S + MISURA_S) return;
  const n = GRADINI[auto.gradino];
  if (misure.regge()) {
    auto.superato = n;
    if (auto.gradino + 1 < GRADINI.length) {
      auto.gradino++;
      auto.tempo = 0;
      popola(GRADINI[auto.gradino]);
      return;
    }
  }
  auto.finita = true;
  const creature = auto.superato ? auto.superato + Math.round(auto.superato * TUNE.quotaFamiglia) + 1 : 0;
  const testo = auto.superato
    ? `Risultato: reggono ${creature.toLocaleString('it-IT')} creature (${auto.superato.toLocaleString('it-IT')} guardie).`
    : 'Risultato: nemmeno il primo gradino regge le soglie.';
  $('esito').textContent = testo;
  document.body.dataset.esito = String(creature);
}

// --- interfaccia ---
function aggiornaHud(sc: Scena): void {
  $('creature').textContent = totale().toLocaleString('it-IT');
  $('fps').textContent = misure.campioni ? Math.round(misure.fpsMedi()).toString() : '…';
  const q = misure.quotaSopraSoglia();
  $('quota').textContent = misure.campioni ? `${Math.round(q * 100)}%` : '…';
  $('quota').dataset.ok = String(q >= QUOTA_MINIMA);
  $('motore').textContent = sc.backend();
}

async function avvia(): Promise<void> {
  const canvas = $<HTMLCanvasElement>('scena');
  const sc = new Scena(canvas, MAX_GUARDIE, MAX_FAMIGLIA);
  await sc.renderer.init();
  sc.orbita = parametri.get('orbita') !== '0';
  window.addEventListener('resize', () => sc.ridimensiona());

  popola(Number(parametri.get('n')) || 1000);

  $('piu').addEventListener('click', () => popola(Math.min(MAX_GUARDIE, Math.round(guardie.count * 1.5) + 100)));
  $('meno').addEventListener('click', () => popola(Math.max(0, Math.round(guardie.count / 1.5))));
  $('auto').addEventListener('click', avviaAuto);
  if (parametri.get('auto') === '1') avviaAuto();

  let prima = performance.now();
  let t = 0;
  let hud = 0;
  const giro = () => {
    const ora = performance.now();
    const ms = ora - prima;
    prima = ora;
    const dt = Math.min(ms / 1000, 0.1);
    t += dt;
    misure.aggiungi(ms);

    aggiornaGuardie(guardie, dt, t);
    aggiornaFamiglia(famiglia, dt, t);
    passoAuto(dt);
    sc.disegna(guardie, famiglia, dt, t);

    hud += dt;
    if (hud > 0.25) {
      hud = 0;
      aggiornaHud(sc);
    }
  };
  sc.renderer.setAnimationLoop(giro);
  document.body.dataset.pronta = 'si';
}

avvia().catch((e: unknown) => {
  $('esito').textContent = `Errore: ${String(e)}`;
  console.error(e);
});
