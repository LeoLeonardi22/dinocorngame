// Livello 1 giocabile: nome, scelta della creatura, da soli o con gli amici, comandi, giro del gioco, schermate di fine.
// Un solo comando (Leo): tenendo premuto la creatura va dove punti e intanto spara.
//
// Con gli amici: chi apre la partita ("host") fa girare il gioco e manda lo stato; gli amici mandano i comandi.
// Parametri utili (nell'indirizzo): ?creatura=dino|unicorno salta nome e scelta (da soli); ?auto=1 gioca da solo (test);
// ?veloce=3 accelera il tempo; ?tocco=1 mostra la levetta anche al computer;
// ?unisciti=<codice> entra nella partita di un amico; ?rete=locale&stanza=x usa due schede (solo test).

import './livello.css';
import { ScenaLivello } from '../scena/livello';
import { aggiorna, bersaglio, giocatore, nuovoLivello, type Comandi, type Livello, type Tipo } from '../nucleo/livello';
import { Sala, pulisciNome, type Posto } from '../rete/sala';
import { trasportoLocale, trasportoPeer } from '../rete/trasporto';

const parametri = new URLSearchParams(location.search);
const AUTO = parametri.get('auto') === '1';
const VELOCE = Math.max(1, Math.min(10, Number(parametri.get('veloce') ?? 1)));
const TOCCO = parametri.get('tocco') === '1' || matchMedia('(pointer: coarse)').matches;
const UNISCITI = parametri.get('unisciti') ?? undefined;
const LOCALE = parametri.get('rete') === 'locale';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scena');
const NOMI: Record<Tipo, string> = { dino: 'Piccolo dino', unicorno: 'Pony unicorno' };

// ---------------------------------------------------------------- comandi
let colpiSparati = 0; // per i test
const comandi: Comandi = { mx: 0, my: 0, dirCamera: Math.PI };
const tasti = new Set<string>();
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return; // mentre si scrive il nome non ci si muove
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

function leggiComandi(l: Livello, mio: string): void {
  let mx = levetta.x;
  let my = levetta.y;
  if (tasti.has('KeyA') || tasti.has('ArrowLeft')) mx -= 1;
  if (tasti.has('KeyD') || tasti.has('ArrowRight')) mx += 1;
  if (tasti.has('KeyW') || tasti.has('ArrowUp')) my += 1;
  if (tasti.has('KeyS') || tasti.has('ArrowDown')) my -= 1;
  comandi.mx = mx;
  comandi.my = my;
  if (AUTO) pilotaAutomatico(l, mio);
}

/** Per i test: va verso la guardia più vicina (e così spara). */
function pilotaAutomatico(l: Livello, mio: string): void {
  const p = giocatore(l, mio);
  const i = bersaglio(l, p.x, p.z, p.dir, Math.PI, 200);
  if (i < 0) {
    comandi.mx = comandi.my = 0;
    return;
  }
  const g = l.guardie[i];
  const d = Math.hypot(g.x - p.x, g.z - p.z);
  // quanto deve girare: a destra se la guardia sta a destra (direzione che cala)
  const scarto = Math.atan2(Math.sin(p.dir - Math.atan2(g.x - p.x, g.z - p.z)), Math.cos(p.dir - Math.atan2(g.x - p.x, g.z - p.z)));
  const forza = d > 2.5 ? 1 : 0.3;
  comandi.mx = Math.max(-1, Math.min(1, scarto * 2)) * forza;
  comandi.my = forza;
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

const schermi = ['nome', 'scelta', 'sala', 'fine'] as const;
function mostra(quale: (typeof schermi)[number] | null): void {
  for (const s of schermi) $(s).hidden = s !== quale;
  document.querySelector<HTMLElement>('.hud')!.hidden = quale !== null && quale !== 'fine';
}

/** Interpolazione per gli amici: lo stato arriva 15 volte al secondo, il disegno 60; le figure scivolano verso lo stato nuovo. */
function avvicina(vista: Livello | null, arrivato: Livello, nuovo: boolean, dt: number): Livello {
  if (!vista || vista.creature.length !== arrivato.creature.length || vista.guardie.length !== arrivato.guardie.length) {
    return structuredClone(arrivato);
  }
  const k = Math.min(1, dt * 14);
  const angolo = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  vista.creature.forEach((c, i) => {
    const a = arrivato.creature[i];
    Object.assign(c, { ...a, x: c.x + (a.x - c.x) * k, z: c.z + (a.z - c.z) * k, dir: angolo(c.dir, a.dir), passo: c.passo + (a.inMoto ? dt * 9 : 0) });
  });
  vista.guardie.forEach((g, i) => {
    const a = arrivato.guardie[i];
    Object.assign(g, { ...a, x: g.x + (a.x - g.x) * k, z: g.z + (a.z - g.z) * k, dir: angolo(g.dir, a.dir), passo: g.passo + dt * 6 });
  });
  if (nuovo) {
    vista.colpi = structuredClone(arrivato.colpi);
    vista.eventi = arrivato.eventi;
  } else {
    for (const c of vista.colpi) {
      c.x += c.vx * dt;
      c.z += c.vz * dt;
    }
  }
  Object.assign(vista, { festa: arrivato.festa, energia: arrivato.energia, esito: arrivato.esito, t: vista.t + dt });
  return vista;
}

// ---------------------------------------------------------------- versione
/** Se sul sito c'è una build più nuova di quella in memoria al telefono, ricarica (la pagina resta in cache 10 minuti). */
async function controllaVersione(): Promise<void> {
  $('versione').textContent = `v ${__VERSIONE__}`;
  try {
    const r = await fetch(`versione.json?t=${Date.now()}`, { cache: 'no-store' });
    const { versione } = (await r.json()) as { versione: string };
    if (versione !== __VERSIONE__ && parametri.get('v') !== versione) {
      const u = new URL(location.href);
      u.searchParams.set('v', versione); // indirizzo nuovo = niente cache
      location.replace(u.toString());
    }
  } catch {
    /* in locale o senza rete: si gioca con quello che c'è */
  }
}

// ---------------------------------------------------------------- avvio
async function avvia(): Promise<void> {
  void controllaVersione();
  const sc = new ScenaLivello(canvas);
  await sc.renderer.init();
  addEventListener('resize', () => sc.ridimensiona());

  // --- il nome, una volta sola (resta nel telefono per la prossima volta)
  const campoNome = $<HTMLInputElement>('campo-nome');
  campoNome.value = localStorage.getItem('dinocorn-nome') ?? '';
  let mioNome = '';

  const carte = [...document.querySelectorAll<HTMLButtonElement>('#scelta .carta[data-tipo]')];
  const carteSala = [...document.querySelectorAll<HTMLButtonElement>('#sala .carta[data-tipo]')];
  const amici = $<HTMLButtonElement>('amici');
  [...carte, amici].forEach((b) => (b.disabled = true));
  const caricati = sc.carica().then(() => {
    $('caricamento').textContent = '';
    [...carte, amici].forEach((b) => (b.disabled = false));
  });

  let livello: Livello | null = null; // da soli e per l'host: il gioco vero
  let vista: Livello | null = null; // per gli amici: quello che si vede
  let ultimoArrivato: Livello | null = null;
  let scelta: Tipo = 'dino';
  let sala: Sala | null = null;
  let mio = 'io';
  let nomi: Record<string, string> = {};
  let toccoPronto = false;
  let sceltaSala: Tipo | null = null; // la creatura toccata in sala, anche prima che il collegamento sia pronto
  let salaApertaA = 0;
  let collegamentoFallito = false;
  let esitoVisto = 'gioco';

  const entraInGioco = () => {
    comandi.dirCamera = sc.dirCamera;
    mostra(null);
    $('aiuto').hidden = TOCCO;
    if (TOCCO && !toccoPronto) preparaTocco();
    toccoPronto = true;
    esitoVisto = 'gioco';
    document.body.dataset.stato = 'gioco';
  };

  const iniziaDaSoli = (tipo: Tipo) => {
    scelta = tipo;
    mio = 'io';
    nomi = { io: mioNome };
    livello = nuovoLivello([{ id: mio, tipo }]);
    sc.prepara(livello, mio, nomi);
    entraInGioco();
  };

  // --- sala d'attesa
  const aggiornaSala = () => {
    if (!sala) return;
    const s = sala;
    $('posti').replaceChildren(
      ...s.posti.map((p: Posto) => {
        const li = document.createElement('li');
        const nome = document.createElement('strong');
        const cosa = document.createElement('span');
        nome.textContent = (p.id === s.io ? `${p.nome} (tu)` : p.nome) + (p.host ? ' · ha aperto la partita' : '');
        cosa.textContent = p.tipo ? NOMI[p.tipo] : 'sta scegliendo…';
        li.append(nome, cosa);
        return li;
      }),
    );
    const mioPosto = s.posti.find((p) => p.id === s.io);
    const mia = sceltaSala ?? mioPosto?.tipo;
    carteSala.forEach((b) => b.setAttribute('aria-pressed', String(mia === b.dataset.tipo)));
    $('giocatori-sala').textContent = `${s.posti.length} di 6 giocatori`;
  };

  const preparaPartitaInRete = (posti: Posto[]) => {
    nomi = Object.fromEntries(posti.map((p) => [p.id, p.nome]));
    mio = sala!.io;
    vista = null;
    ultimoArrivato = null;
    if (sala!.host) {
      livello = nuovoLivello(posti.map((p) => ({ id: p.id, tipo: p.tipo! })));
      sc.prepara(livello, mio, nomi);
      entraInGioco();
    } else {
      livello = null; // si prepara con il primo stato che arriva
      $('stato-sala').textContent = 'Si parte!';
    }
  };

  const nonCollegato = (perche: string) => {
    if (collegamentoFallito || sala?.collegato) return;
    collegamentoFallito = true;
    $('stato-sala').textContent = perche;
    $('conto').textContent = '';
    // chi è invitato in sala può solo scegliere la creatura (Leo): niente bottoni in più, solo la spiegazione
    $('non-collegato').hidden = !sala?.host && UNISCITI !== undefined;
    $('giocatori-sala').textContent = '';
  };

  const apriSala = async (host: boolean) => {
    mostra('sala');
    salaApertaA = performance.now();
    collegamentoFallito = false;
    sceltaSala = null;
    $('non-collegato').hidden = true;
    $('stato-sala').textContent = host ? 'Apro la partita…' : 'Mi collego alla partita…';
    $('invito').hidden = !host;
    $('si-parte').hidden = !host;
    $('come-si-gioca').hidden = host; // chi arriva dal link non conosce il gioco: gli si dice cosa succederà
    try {
      const stanza = parametri.get('stanza') ?? Math.random().toString(36).slice(2, 8);
      const t = LOCALE ? trasportoLocale(UNISCITI ?? stanza, UNISCITI) : await trasportoPeer(UNISCITI);
      sala = new Sala(t, host, mioNome);
      if (sceltaSala) sala.scegli(sceltaSala); // toccata mentre il collegamento si apriva
    } catch {
      nonCollegato('Non riesco a collegarmi. Controlla la connessione e riprova.');
      return;
    }
    sala.onErrore = (tipo) =>
      nonCollegato(
        tipo === 'peer-unavailable'
          ? 'Questa partita non c’è più: fatti mandare un link nuovo.'
          : 'Non riesco a collegarmi alla partita. Alcune reti del telefono bloccano il gioco fra amici: prova con il wifi.',
      );
    if (host) {
      const link = new URL(location.href);
      link.search = '';
      link.searchParams.set('unisciti', sala.codice);
      if (LOCALE) link.searchParams.set('rete', 'locale');
      $<HTMLInputElement>('link').value = link.toString();
      $('stato-sala').textContent = 'Manda il link agli amici: hanno tempo fino allo zero per entrare e scegliere.';
    } else {
      $('stato-sala').textContent = 'Mi collego alla partita di chi ti ha invitato… intanto scegli la tua creatura.';
    }
    sala.onSala = () => {
      if (!sala!.host && !collegamentoFallito) $('stato-sala').textContent = 'Ci sei! Scegli la tua creatura: si parte allo zero.';
      if (sala!.fase === 'sala') {
        livello = null;
        vista = null;
        mostra('sala');
      }
      aggiornaSala();
    };
    sala.onVia = (posti) => preparaPartitaInRete(posti);
    sala.onAttendi = () => {
      mostra('sala');
      $('stato-sala').textContent = 'La partita è già iniziata: entri alla prossima.';
    };
    sala.onHostUscito = () => {
      // la sala finisce qui: senza questo il ciclo di disegno riprendeva l'ultimo stato e nascondeva la schermata
      sala = null;
      livello = vista = null;
      $('titolo-fine').textContent = 'Chi ha aperto la partita è uscito';
      $('testo-fine').textContent = 'La partita è finita per tutti. Apri una partita tua e manda il link ai tuoi amici.';
      $('rigioca').hidden = true;
      $('cambia').hidden = true;
      $('da-solo').hidden = false;
      mostra('fine');
    };
    aggiornaSala();
  };

  // --- bottoni
  $('form-nome').addEventListener('submit', (e) => {
    e.preventDefault();
    mioNome = pulisciNome(campoNome.value) || 'Senza nome';
    localStorage.setItem('dinocorn-nome', mioNome);
    if (UNISCITI) void caricati.then(() => apriSala(false));
    else mostra('scelta');
  });
  carte.forEach((b) => b.addEventListener('click', () => iniziaDaSoli(b.dataset.tipo as Tipo)));
  amici.addEventListener('click', () => void apriSala(true));
  carteSala.forEach((b) =>
    b.addEventListener('click', () => {
      // risponde subito al tocco, anche se il collegamento non è ancora pronto: la scelta parte appena c'è
      sceltaSala = b.dataset.tipo as Tipo;
      carteSala.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      sala?.scegli(sceltaSala);
    }),
  );
  $('riprova-sala').addEventListener('click', () => location.reload());
  // fuori dalla partita degli amici si riparte dal flusso normale: scelta della creatura o "Gioca con gli amici"
  const daSolo = () => location.assign(`${location.pathname}?inizio=scelta`);
  // "Apri una partita tua": una stanza nuova, con il link da mandare ai propri amici (Leo: più link, più giro)
  const partitaTua = () => location.assign(`${location.pathname}?inizio=sala${LOCALE ? '&rete=locale' : ''}`);
  $('da-solo-sala').addEventListener('click', daSolo);
  $('si-parte').addEventListener('click', () => {
    if (sala?.host) preparaPartitaInRete(sala.parti());
  });
  $('condividi').addEventListener('click', async () => {
    const url = $<HTMLInputElement>('link').value;
    try {
      if (navigator.share) await navigator.share({ title: 'DinoCorn', text: 'Vieni a difendere la festa con me!', url });
      else {
        await navigator.clipboard.writeText(url);
        $('stato-sala').textContent = 'Link copiato: incollalo nella chat con gli amici.';
      }
    } catch {
      /* condivisione annullata */
    }
  });
  $('rigioca').addEventListener('click', () => {
    if (sala) sala.ancora(); // stessa stanza, stessi amici: anche chi è invitato può ripartire
    else iniziaDaSoli(scelta);
  });
  $('cambia').addEventListener('click', () => {
    mostra('scelta');
    document.body.dataset.stato = 'scelta';
  });
  $('da-solo').addEventListener('click', partitaTua);

  const mostraFine = (l: Livello) => {
    const vinto = l.esito === 'vittoria';
    $('titolo-fine').textContent = vinto ? 'La festa è salva!' : 'Hanno smontato il sound system';
    $('testo-fine').textContent = vinto
      ? `Tutte le ${l.guardie.length} guardie sono passate dalla vostra parte e ballano con voi.`
      : 'Riprova: convertile prima che arrivino alle casse. Tieni premuto e punta verso di loro: mentre corri, spari.';
    const inRete = sala !== null;
    $('rigioca').querySelector('strong')!.textContent = inRete ? 'Di nuovo insieme' : 'Rigioca';
    $('cambia').hidden = inRete;
    // invitati: a fine partita possono restare per la prossima oppure, se vogliono, giocare da soli e da lì aprire una
    // partita loro con i loro amici (Leo: così il gioco gira di più)
    const invitato = inRete && !sala!.host;
    $('rigioca').hidden = false;
    $('da-solo').hidden = !invitato;
    if (invitato) $('testo-fine').textContent += ' Rigioca con gli stessi amici, oppure apri una partita tua e invita i tuoi.';
    mostra('fine');
    $('rigioca').focus();
  };

  // anteprima dietro le schermate: il deserto con le creature ferme
  const anteprima = nuovoLivello('dino');
  let anteprimaPronta = false;
  void caricati.then(() => {
    if (!livello && !vista) sc.prepara(anteprima, 'io', {});
    anteprimaPronta = true;
  });
  if (UNISCITI) $('benvenuto').textContent = 'Un amico ti ha invitato a difendere la festa. Scrivi il tuo nome: gli altri lo vedranno sopra la tua creatura.';
  if (!TOCCO) $('come-guidare').innerHTML = '<strong>Tieni premuto W A S D o le frecce</strong>: la tua creatura corre e intanto spara magia.';
  mostra('nome');

  let prima = performance.now();
  sc.renderer.setAnimationLoop((ora) => {
    const dt = Math.min(0.05, (ora - prima) / 1000);
    prima = ora;

    // sala: conto alla rovescia, e l'host fa partire quando scade
    if (sala && sala.fase === 'sala' && !sala.collegato) {
      $('conto').textContent = '';
      if (performance.now() - salaApertaA > 15000)
        nonCollegato('Non riesco a collegarmi alla partita. Alcune reti del telefono bloccano il gioco fra amici: prova con il wifi, oppure riprova.');
    } else if (sala && sala.fase === 'sala') {
      const s = sala.secondiRimasti;
      $('conto').textContent = s > 0 ? `Si parte tra ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Si parte!';
      if (sala.host && s === 0) preparaPartitaInRete(sala.parti());
    }

    // amico: disegna lo stato che arriva dall'host e gli manda i comandi
    if (sala && !sala.host && sala.fase === 'gioco' && sala.statoRicevuto) {
      const arrivato = sala.statoRicevuto;
      const nuovo = arrivato !== ultimoArrivato;
      ultimoArrivato = arrivato;
      const primaVolta = !vista;
      vista = avvicina(vista, arrivato, nuovo, dt);
      if (primaVolta) {
        sc.prepara(vista, mio, nomi);
        entraInGioco();
      }
      leggiComandi(vista, mio);
      comandi.dirCamera = sc.dirCamera;
      sala.mandaComandi(comandi);
      sc.disegna(vista, dt);
      for (const e of vista.eventi) if (e.tipo === 'sparo' && e.id === mio) colpiSparati++;
      vista.eventi = [];
      aggiornaHud(vista);
      if (esitoVisto === 'gioco' && vista.esito !== 'gioco') {
        esitoVisto = vista.esito;
        document.body.dataset.stato = vista.esito;
        const l = vista;
        setTimeout(() => mostraFine(l), 1200);
      }
      return;
    }

    if (!livello) {
      if (anteprimaPronta) sc.disegna(anteprima, dt);
      return;
    }
    const l = livello;
    leggiComandi(l, mio);
    const eraInGioco = l.esito === 'gioco';
    for (let k = 0; k < VELOCE; k++) {
      comandi.dirCamera = sc.dirCamera;
      aggiorna(l, sala ? { ...sala.comandi, [mio]: comandi } : comandi, dt);
    }
    sc.disegna(l, dt);
    for (const e of l.eventi) if (e.tipo === 'sparo' && e.id === mio) colpiSparati++;
    sala?.mandaStato(l);
    l.eventi.length = 0;
    aggiornaHud(l);
    if (eraInGioco && l.esito !== 'gioco') {
      document.body.dataset.stato = l.esito;
      setTimeout(() => mostraFine(l), 1200);
    }
  });

  // aggancio per i test automatici
  (window as unknown as { __livello: unknown }).__livello = {
    stato: () => {
      const l = livello ?? vista;
      return (
        l && {
          esito: l.esito,
          festa: l.festa,
          convertite: l.guardie.filter((g) => g.stato === 'convertita').length,
          giocatore: giocatore(l, mio).tipo,
          creature: l.creature.length,
          guardie: l.guardie.length,
          persone: l.creature.filter((c) => c.giocatore).length,
          t: l.t,
        }
      );
    },
    motore: () => sc.backend(),
    colpi: () => colpiSparati,
    // per i test della levetta: dove sta il giocatore e dove punta la destra dello schermo nel mondo
    posizione: () => {
      const l = livello ?? vista;
      return l && { x: giocatore(l, mio).x, z: giocatore(l, mio).z, dir: giocatore(l, mio).dir };
    },
    /** posizione di un giocatore qualsiasi per id (test di rete, lato host) */
    posizioneDi: (id: string) => livello && { x: giocatore(livello, id).x, z: giocatore(livello, id).z },
    sala: () => sala && { io: sala.io, posti: sala.posti, fase: sala.fase, kb: sala.kbAlSecondo },
    destraSchermo: () => {
      const e = sc.camera.matrixWorld.elements;
      return { x: e[0], z: e[2] };
    },
  };
  document.body.dataset.pronta = 'si';

  // chi arriva da "Apri una partita tua" ha già un nome: si apre subito la sua stanza, con il link da condividere
  if (parametri.get('inizio') === 'sala' && !UNISCITI && localStorage.getItem('dinocorn-nome')) {
    mioNome = localStorage.getItem('dinocorn-nome')!;
    await caricati;
    void apriSala(true);
  }

  // chi arriva da "Gioca da solo" ha già un nome: si va dritti alla scelta
  if (parametri.get('inizio') === 'scelta' && !UNISCITI && localStorage.getItem('dinocorn-nome')) {
    mioNome = localStorage.getItem('dinocorn-nome')!;
    mostra('scelta');
    document.body.dataset.stato = 'scelta';
  }

  // scorciatoia per i test e per chi rigioca: ?creatura= salta nome e scelta
  const subito = parametri.get('creatura');
  if ((subito === 'dino' || subito === 'unicorno') && !UNISCITI) {
    mioNome = localStorage.getItem('dinocorn-nome') || 'Tu';
    await caricati;
    iniziaDaSoli(subito);
  }
}

void avvia();
