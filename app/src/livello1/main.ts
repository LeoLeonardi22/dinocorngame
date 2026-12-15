// Livello 1 giocabile: scelta della creatura, comandi (tastiera o tocco), giro del gioco, schermate di fine.
// Un solo comando (Leo): tenendo premuto la creatura va dove punti e intanto spara.
// Parametri utili per le prove (nell'indirizzo): ?creatura=dino|unicorno salta la scelta;
// ?auto=1 gioca da solo (per i test); ?veloce=3 accelera il tempo; ?tocco=1 mostra i comandi a tocco anche al computer.

import './livello.css';
import { ScenaLivello } from '../scena/livello';
import { aggiorna, bersaglio, giocatore, nuovoLivello, type Comandi, type Livello, type Tipo } from '../nucleo/livello';

const parametri = new URLSearchParams(location.search);
const AUTO = parametri.get('auto') === '1';
const VELOCE = Math.max(1, Math.min(10, Number(parametri.get('veloce') ?? 1)));
const TOCCO = parametri.get('tocco') === '1' || matchMedia('(pointer: coarse)').matches;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scena');

// ---------------------------------------------------------------- comandi
let colpiSparati = 0; // per i test
const comandi: Comandi = { mx: 0, my: 0, dirCamera: Math.PI };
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
    // la levetta compare sotto il pollice, dove tocca
    cx = e.clientX;
    cy = e.clientY;
    const zonaR = zona.getBoundingClientRect(); // la levetta si posiziona dentro la zona, non nello schermo
    base.style.left = `${cx - zonaR.left - 56}px`;
    base.style.top = `${cy - zonaR.top - 56}px`;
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
    levetta = { x: dx / RAGGIO, y: -dy / RAGGIO };
  });
  zona.addEventListener('pointerup', rilascia);
  zona.addEventListener('pointercancel', rilascia);

}

function leggiComandi(l: Livello): void {
  let mx = levetta.x;
  let my = levetta.y;
  if (tasti.has('KeyA') || tasti.has('ArrowLeft')) mx -= 1;
  if (tasti.has('KeyD') || tasti.has('ArrowRight')) mx += 1;
  if (tasti.has('KeyW') || tasti.has('ArrowUp')) my += 1;
  if (tasti.has('KeyS') || tasti.has('ArrowDown')) my -= 1;
  comandi.mx = mx;
  comandi.my = my;
  if (AUTO) pilotaAutomatico(l);
}

/** Per i test: va verso la guardia più vicina (e così spara). */
function pilotaAutomatico(l: Livello): void {
  const p = giocatore(l);
  const i = bersaglio(l, p.x, p.z, p.dir, Math.PI, 200);
  if (i < 0) {
    comandi.mx = comandi.my = 0;
    return;
  }
  const g = l.guardie[i];
  const d = Math.hypot(g.x - p.x, g.z - p.z);
  const voluta = comandi.dirCamera - Math.atan2(g.x - p.x, g.z - p.z); // l'inverso di come le regole leggono la levetta
  const forza = d > 2.5 ? 1 : 0.3;
  comandi.mx = Math.sin(voluta) * forza;
  comandi.my = Math.cos(voluta) * forza;
}

// ---------------------------------------------------------------- HUD e schermate
const festaEl = $('festa');
const barra = festaEl.parentElement!;
function aggiornaHud(l: Livello): void {
  festaEl.style.width = `${Math.round(l.festa * 100)}%`;
  barra.setAttribute('aria-valuenow', String(Math.round(l.festa * 100)));
  barra.dataset.pericolo = String(l.guardie.some((g) => g.stato === 'smonta'));
  $('convertite').textContent = String(l.guardie.filter((g) => g.stato === 'convertita').length);
  $('totale').textContent = String(l.guardie.length);
}

function mostraFine(l: Livello): void {
  const vinto = l.esito === 'vittoria';
  $('titolo-fine').textContent = vinto ? 'La festa è salva!' : 'Hanno smontato il sound system';
  $('testo-fine').textContent = vinto
    ? `Tutte le ${l.guardie.length} guardie sono passate dalla vostra parte e ballano con voi.`
    : 'Riprova: convertile prima che arrivino alle casse. Tieni premuto e punta verso di loro: mentre corri, spari.';
  $('fine').hidden = false;
  $('rigioca').focus();
}

// ---------------------------------------------------------------- avvio
async function avvia(): Promise<void> {
  const sc = new ScenaLivello(canvas);
  await sc.renderer.init();
  addEventListener('resize', () => sc.ridimensiona());
  const caricamento = $('caricamento');
  const carte = [...document.querySelectorAll<HTMLButtonElement>('#scelta .carta')];
  carte.forEach((b) => (b.disabled = true));
  await sc.carica();
  caricamento.textContent = '';
  carte.forEach((b) => (b.disabled = false));

  let livello: Livello | null = null;
  let scelta: Tipo = 'dino';

  const inizia = (tipo: Tipo) => {
    scelta = tipo;
    livello = nuovoLivello(tipo);
    sc.prepara(livello);
    comandi.dirCamera = sc.dirCamera;
    $('scelta').hidden = true;
    $('fine').hidden = true;
    document.querySelector<HTMLElement>('.hud')!.hidden = false;
    $('aiuto').hidden = TOCCO;
    if (TOCCO) preparaToccoUnaVolta();
    document.body.dataset.stato = 'gioco';
  };
  let toccoPronto = false;
  const preparaToccoUnaVolta = () => {
    if (!toccoPronto) preparaTocco();
    toccoPronto = true;
  };

  carte.forEach((b) => b.addEventListener('click', () => inizia(b.dataset.tipo as Tipo)));
  $('rigioca').addEventListener('click', () => inizia(scelta));
  $('cambia').addEventListener('click', () => {
    $('fine').hidden = true;
    $('scelta').hidden = false;
    document.body.dataset.stato = 'scelta';
  });

  // anteprima dietro la schermata di scelta: il deserto con le creature ferme
  const anteprima = nuovoLivello('dino');
  sc.prepara(anteprima);

  let prima = performance.now();
  sc.renderer.setAnimationLoop((ora) => {
    const dt = Math.min(0.05, (ora - prima) / 1000);
    prima = ora;
    if (!livello) {
      sc.disegna(anteprima, dt);
      return;
    }
    const l = livello;
    leggiComandi(l);
    const eraInGioco = l.esito === 'gioco';
    for (let k = 0; k < VELOCE; k++) {
      comandi.dirCamera = sc.dirCamera;
      aggiorna(l, comandi, dt);
    }
    const comanda = Math.hypot(comandi.mx, comandi.my) > 0.12;
    sc.disegna(l, dt, !comanda);
    for (const e of l.eventi) if (e.tipo === 'sparo' && e.giocatore) colpiSparati++;
    l.eventi.length = 0;
    aggiornaHud(l);
    if (eraInGioco && l.esito !== 'gioco') {
      document.body.dataset.stato = l.esito;
      setTimeout(() => mostraFine(l), 1200);
    }
  });

  // aggancio per i test automatici
  (window as unknown as { __livello: unknown }).__livello = {
    stato: () =>
      livello && {
        esito: livello.esito,
        festa: livello.festa,
        convertite: livello.guardie.filter((g) => g.stato === 'convertita').length,
        giocatore: giocatore(livello).tipo,
        t: livello.t,
      },
    motore: () => sc.backend(),
    colpi: () => colpiSparati,
    // per i test della levetta: dove sta il giocatore e dove punta la destra dello schermo nel mondo
    posizione: () => livello && { x: giocatore(livello).x, z: giocatore(livello).z },
    destraSchermo: () => {
      const e = sc.camera.matrixWorld.elements;
      return { x: e[0], z: e[2] };
    },
  };
  document.body.dataset.pronta = 'si';
  const subito = parametri.get('creatura');
  if (subito === 'dino' || subito === 'unicorno') inizia(subito);
}

void avvia();
