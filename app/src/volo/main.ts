// Prova di volo (Leo, 2026-12-15): il DinoCorn alato, un dito solo, un'orda di guardie sul sound system.
// Parametri: ?auto=1 vola da solo (test); ?veloce=3 accelera il tempo; ?tocco=1 mostra la levetta anche al computer.

import '../livello1/livello.css';
import { ScenaVolo } from '../scena/volo';
import { aggiornaVolo, nuovoVolo, pilotaVolo, VOLO, type ComandiVolo, type Volo } from '../nucleo/volo';

const parametri = new URLSearchParams(location.search);
const AUTO = parametri.get('auto') === '1';
const VELOCE = Math.max(1, Math.min(10, Number(parametri.get('veloce') ?? 1)));
const TOCCO = parametri.get('tocco') === '1' || matchMedia('(pointer: coarse)').matches;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ---------------------------------------------------------------- comandi (come nel livello 1: una levetta sotto il pollice)
const tasti = new Set<string>();
addEventListener('keydown', (e) => {
  tasti.add(e.code);
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => tasti.delete(e.code));
addEventListener('blur', () => tasti.clear());
let levetta = { x: 0, y: 0 };

function preparaTocco(): void {
  $('tocco').hidden = false;
  const zona = $('zona-levetta');
  const base = $('levetta');
  const pomello = $('pomello');
  const RAGGIO = 52;
  let id: number | null = null;
  let cx = 0;
  let cy = 0;
  const rilascia = () => {
    id = null;
    levetta = { x: 0, y: 0 };
    pomello.style.transform = '';
    base.style.left = base.style.top = base.style.bottom = '';
  };
  zona.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId;
    zona.setPointerCapture(e.pointerId);
    cx = e.clientX;
    cy = e.clientY;
    const r = zona.getBoundingClientRect();
    base.style.left = `${cx - r.left - 56}px`;
    base.style.top = `${cy - r.top - 56}px`;
    base.style.bottom = 'auto';
  });
  zona.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > RAGGIO) {
      dx *= RAGGIO / d;
      dy *= RAGGIO / d;
    }
    pomello.style.transform = `translate(${dx}px, ${dy}px)`;
    // appena si tocca si spara: anche il dito fermo conta come "tenuto premuto"
    levetta = { x: dx / RAGGIO, y: -dy / RAGGIO };
  });
  zona.addEventListener('pointerup', rilascia);
  zona.addEventListener('pointercancel', rilascia);
}

function leggiComandi(v: Volo): ComandiVolo {
  if (AUTO) return pilotaVolo(v);
  let mx = levetta.x;
  let my = levetta.y;
  if (tasti.has('KeyA') || tasti.has('ArrowLeft')) mx -= 1;
  if (tasti.has('KeyD') || tasti.has('ArrowRight')) mx += 1;
  if (tasti.has('KeyW') || tasti.has('ArrowUp')) my += 1;
  if (tasti.has('KeyS') || tasti.has('ArrowDown')) my -= 1;
  return { mx, my };
}

// ---------------------------------------------------------------- avvio
async function avvia(): Promise<void> {
  $('versione').textContent = `v ${__VERSIONE__}`;
  if (!TOCCO) $('come-guidare').innerHTML = '<strong>Tieni premuto W A S D o le frecce</strong>: A e D virano, W scende in picchiata, S risale.';
  const sc = new ScenaVolo($<HTMLCanvasElement>('scena'));
  await sc.base.renderer.init();
  addEventListener('resize', () => sc.ridimensiona());
  let volo = nuovoVolo();
  await sc.carica(volo.totale);
  $('caricamento').textContent = 'Tieni il dito e trascina';
  $<HTMLButtonElement>('vola').disabled = false;

  let inGioco = false;
  let esitoVisto = 'gioco';
  const mostra = (quale: 'inizio' | 'fine' | null) => {
    $('inizio').hidden = quale !== 'inizio';
    $('fine').hidden = quale !== 'fine';
    document.querySelector<HTMLElement>('.hud')!.hidden = quale === 'inizio';
  };
  const parti = () => {
    volo = nuovoVolo();
    $('totale').textContent = String(volo.totale);
    inGioco = true;
    esitoVisto = 'gioco';
    mostra(null);
    $('aiuto').hidden = TOCCO;
    if (TOCCO && $('tocco').hidden) preparaTocco();
    document.body.dataset.stato = 'gioco';
  };
  $('vola').addEventListener('click', parti);
  $('rigioca').addEventListener('click', parti);

  const festa = $('festa');
  let prima = performance.now();
  sc.base.renderer.setAnimationLoop((ora) => {
    const dt = Math.min(0.05, (ora - prima) / 1000);
    prima = ora;
    if (inGioco) {
      const k = leggiComandi(volo);
      for (let i = 0; i < VELOCE; i++) aggiornaVolo(volo, k, dt);
      festa.style.width = `${Math.round(volo.festa * 100)}%`;
      festa.parentElement!.dataset.pericolo = String(volo.festa < 0.999 && volo.esito === 'gioco');
      $('convertite').textContent = String(volo.convertite);
      $('ondata').textContent = `${volo.ondata} di ${VOLO.ondate.length}`;
      if (volo.esito !== 'gioco' && esitoVisto === 'gioco') {
        esitoVisto = volo.esito;
        const vinto = volo.esito === 'vittoria';
        $('titolo-fine').textContent = vinto ? 'La festa è salva!' : 'Hanno smontato il sound system';
        $('testo-fine').textContent = vinto
          ? `Tutte le ${volo.totale} guardie ballano con voi, in ${Math.round(volo.t)} secondi.`
          : `Ne hai convertite ${volo.convertite} su ${volo.totale}. Scendi in picchiata sulle guardie vicine alle casse: lì l'arcobaleno è più preciso.`;
        document.body.dataset.stato = volo.esito;
        setTimeout(() => mostra('fine'), 1200);
      }
    } else {
      // dietro la schermata iniziale l'alato gira in tondo sopra il deserto
      aggiornaVolo(volo, { mx: 0.25, my: 0 }, 0);
      volo.alato.dir += dt * 0.3;
      volo.alato.x = Math.sin(volo.alato.dir - Math.PI / 2) * 30;
      volo.alato.z = Math.cos(volo.alato.dir - Math.PI / 2) * 30;
      volo.t += dt;
    }
    sc.disegna(volo, dt);
  });

  // per i test
  (window as unknown as { __volo: unknown }).__volo = {
    stato: () => ({ esito: volo.esito, festa: volo.festa, convertite: volo.convertite, totale: volo.totale, ondata: volo.ondata, t: volo.t, quota: volo.alato.y, dir: volo.alato.dir, spara: volo.alato.spara, inGioco }),
    motore: () => sc.base.backend(),
  };
  document.body.dataset.pronta = 'si';
}

void avvia();
