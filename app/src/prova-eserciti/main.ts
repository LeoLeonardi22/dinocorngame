// Prova tecnica degli eserciti (fase 2 del piano, docs/piano/ROADMAP.md).
// Domanda: quante creature regge il browser del telefono restando sopra le soglie di docs/tecnica/PRESTAZIONI.md?
//
// Parametri nell'indirizzo:  ?n=2000  guardie di partenza · &auto=1 parte da sola la prova automatica · &orbita=0 telecamera ferma
// Rete:  &unisciti=<codice> entra nella partita di un host · &modo=condiviso|completo · &rete=locale (solo test, due schede)

import '../stile.css';
import { Esercito, TUNE, aggiornaFamiglia, aggiornaGuardie, raggioPartenza, rifinisciRicevute } from '../nucleo/esercito';
import { Misure, QUOTA_MINIMA } from '../nucleo/misure';
import { Scena } from '../scena/scena';
import { type Modo, Partita } from '../rete/partita';
import { trasportoLocale, trasportoPeer } from '../rete/trasporto';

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
/** Secondi di marcia dall'ultimo cambio di esercito: è tutto ciò che serve per sapere dove sono le guardie. */
let tMarcia = 0;
let partita: Partita | null = null;
const unisciti = parametri.get('unisciti') ?? undefined;
const ospite = unisciti !== undefined;
let modo: Modo = parametri.get('modo') === 'completo' ? 'completo' : 'condiviso';

function popola(nGuardie: number): void {
  guardie.imposta(nGuardie, TUNE.raggioPartenzaMin, raggioPartenza(nGuardie), 1);
  famiglia.imposta(Math.round(nGuardie * TUNE.quotaFamiglia), 6, TUNE.raggioAssedio - 2, 2);
  misure.azzera();
  tMarcia = 0;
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
  if (partita) {
    $('giocatori').textContent = `${partita.giocatori} di 6`;
    const kb = partita.host ? partita.kbUscita : partita.kbEntrata;
    $('dati').textContent = `${kb < 10 ? kb.toFixed(1).replace('.', ',') : Math.round(kb)} kB/s`;
    $('ritardo').textContent = partita.collegato ? `${Math.round(partita.ritardo)} ms` : '…';
  }
}

async function avviaRete(): Promise<void> {
  const locale = parametri.get('rete') === 'locale';
  const stanza = parametri.get('stanza') ?? 'prova';
  $('stato-rete').textContent = ospite ? 'Mi collego all\'host…' : 'Preparo l\'invito…';
  const t = locale ? trasportoLocale(unisciti ?? stanza, unisciti) : await trasportoPeer(unisciti);
  partita = new Partita(t, !ospite, modo);
  partita.ricevaIn(guardie);
  document.body.dataset.ruolo = ospite ? 'ospite' : 'host';
  $('rete').hidden = false;
  $('modo').textContent = modo === 'completo' ? 'stato completo' : 'simulazione condivisa';
  if (ospite) {
    $('stato-rete').textContent = 'Sei un ospite: l\'host guida la prova.';
    return;
  }
  const link = new URL(location.href);
  link.search = '';
  link.searchParams.set('unisciti', partita.codice);
  link.searchParams.set('modo', modo);
  if (locale) link.searchParams.set('rete', 'locale');
  $<HTMLInputElement>('link').value = link.toString();
  $('invito').hidden = false;
  $('stato-rete').textContent = 'Manda il link agli amici (fino a 5).';
}

async function avvia(): Promise<void> {
  const canvas = $<HTMLCanvasElement>('scena');
  const sc = new Scena(canvas, MAX_GUARDIE, MAX_FAMIGLIA);
  await sc.renderer.init();
  sc.orbita = parametri.get('orbita') !== '0';
  window.addEventListener('resize', () => sc.ridimensiona());

  popola(Number(parametri.get('n')) || 1000);

  $('invita').addEventListener('click', () => {
    $('invita').hidden = true;
    avviaRete().catch((e: unknown) => ($('stato-rete').textContent = `Rete non disponibile: ${String(e)}`));
  });
  $('cambia-modo').addEventListener('click', () => {
    const u = new URL(location.href);
    u.searchParams.set('modo', modo === 'completo' ? 'condiviso' : 'completo');
    location.href = u.toString();
  });
  $('condividi').addEventListener('click', async () => {
    const url = $<HTMLInputElement>('link').value;
    if (navigator.share) await navigator.share({ title: 'DinoCorn: prova di rete', url }).catch(() => {});
    else await navigator.clipboard.writeText(url);
  });
  if (ospite) {
    $('invita').hidden = true;
    for (const id of ['piu', 'meno', 'auto']) $<HTMLButtonElement>(id).disabled = true;
    avviaRete().catch((e: unknown) => ($('stato-rete').textContent = `Rete non disponibile: ${String(e)}`));
  } else if (parametri.get('rete') === 'locale') {
    $('invita').click();
  }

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

    if (ospite && partita) {
      // l'ospite si adegua al numero di guardie dell'host, poi le muove secondo il modo scelto
      if (partita.nHost >= 0 && partita.nHost !== guardie.count) popola(partita.nHost);
      if (modo === 'completo') rifinisciRicevute(guardie, t);
      else aggiornaGuardie(guardie, partita.tMarciaStimato());
    } else {
      tMarcia += dt;
      aggiornaGuardie(guardie, tMarcia);
      passoAuto(dt);
    }
    aggiornaFamiglia(famiglia, dt, t);
    partita?.aggiorna(dt, guardie, tMarcia);
    sc.disegna(guardie, famiglia, dt, t);

    hud += dt;
    if (hud > 0.25) {
      hud = 0;
      aggiornaHud(sc);
    }
  };
  sc.renderer.setAnimationLoop(giro);
  // Aggancio per i test automatici: leggono le posizioni per confrontare host e ospite.
  (window as unknown as { __prova: unknown }).__prova = { guardie, partita: () => partita, tMarcia: () => tMarcia, eroe: () => sc.modelloEroe };
  document.body.dataset.pronta = 'si';
}

avvia().catch((e: unknown) => {
  $('esito').textContent = `Errore: ${String(e)}`;
  console.error(e);
});
