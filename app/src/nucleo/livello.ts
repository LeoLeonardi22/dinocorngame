// Regole del livello 1, senza grafica: chi si muove, chi spara, chi si converte, quando si vince o si perde.
// Niente Three.js qui dentro: così le regole si provano da sole e domani girano uguali per tutti i giocatori.
//
// Decisioni di Leo (2026-12-15): il sound system va difeso (le guardie lo smontano = sconfitta, tutte convertite =
// vittoria); si sceglie una creatura all'inizio e si resta quella, le altre le guida il gioco.
// Comandi (Leo, 2026-12-15, seconda versione): un solo comando. Tenendo premuto la creatura va dove punti e intanto
// spara dritto davanti a sé; niente tasto separato e niente mira assistita.
// Assi: x a destra, z in avanti; una direzione "dir" guarda verso (sin dir, cos dir). Il sound system sta in (0, 0).

export type Tipo = 'dino' | 'unicorno';
export type Esito = 'gioco' | 'vittoria' | 'sconfitta';

export interface Creatura {
  tipo: Tipo;
  x: number;
  z: number;
  dir: number;
  ricarica: number; // secondi prima del prossimo colpo
  passo: number; // fase dei saltelli
  inMoto: boolean;
  giocatore: boolean; // guidata da una persona
  id: string; // chi la guida ('' se la guida il gioco)
}

export interface Guardia {
  x: number;
  z: number;
  dir: number;
  conversione: number; // da 0 a 1: a 1 si trasforma
  stato: 'marcia' | 'smonta' | 'convertita';
  variante: number; // quale trasformazione (drag, harness, hippie...)
  passo: number;
  posto: number; // angolo del suo posto nella festa, quando è convertita
  colpitaDa: number; // secondi dall'ultimo colpo, per il lampo
}

export interface Colpo {
  tipo: Tipo; // il dino spara bolle, il pony stelline
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vita: number;
  bersaglio: number; // indice della guardia mirata, -1 se nessuna
  forza: number; // quanta conversione porta
}

export interface Comandi {
  /** levetta o tasti: x a destra, y in avanti, rispetto alla telecamera; lunghezza fino a 1 */
  mx: number;
  my: number;
  /** direzione della telecamera (dove "avanti" punta), per tradurre la levetta */
  dirCamera: number;
}

/** Numeri di taratura: si cambiano qui, non sparsi nel codice. */
export const REGOLE = {
  raggioArena: 46,
  partenzaGuardie: 36, // a che distanza dal sound system compaiono
  velGuardia: 1.6,
  raggioSoundSystem: 5.4, // casse a cerchio, consolle e chi balla: la famiglia non ci entra
  raggioSmonta: 6.2, // a questa distanza iniziano a smontare (appena fuori dalle casse)
  smontaAlSecondo: 0.04, // quanta festa toglie ogni guardia al secondo
  velCreatura: 6.5,
  giroCreatura: 7, // quanto in fretta si girano le creature guidate dal gioco (radianti al secondo, circa)
  sterzo: 2.6, // quanto in fretta gira il giocatore con la levetta tutta a destra o a sinistra (radianti al secondo)
  cadenzaGiocatore: 0.22, // secondi fra due colpi
  cadenzaAiutanti: 1.8, // le creature guidate dal gioco sparano più piano e più leggero: il giocatore conta
  forzaAiutanti: 0.07, // da soli convertono 2 o 3 guardie su 4: senza il giocatore la festa si perde
  difesaAiutanti: 12, // gli aiutanti restano entro questa distanza dal sound system
  velColpo: 24,
  vitaColpo: 1.3,
  conversionePerColpo: 0.2, // 5 colpi per convertire
  conoMira: 0.6, // radianti: solo per le creature guidate dal gioco, che scelgono chi mirare
  distanzaMira: 30,
  distanzaAiutanti: 11,
  raggioColpo: 0.9,
  raggioFesta: [8, 12] as const, // dove ballano i convertiti
  // Multigiocatore (Leo, 2026-12-15): battaglia più grande a prescindere da quanti giocano, "tipo 30-40 guardie".
  guardieInCompagnia: 32, // guardie con 2 giocatori...
  guardiePerAmico: 2, // ...più queste per ogni giocatore in più (6 giocatori: 40)
  famigliaPerGuardia: 0.5, // la famiglia è metà delle guardie: tocca ai giocatori fare la differenza
  guardiePerSquadra: 4, // arrivano a squadre, una dietro l'altra, da lati diversi
  distanzaSquadre: 8, // metri fra una squadra e la successiva: le ultime arrivano più tardi
};

/** Quante guardie e quante creature, dato il numero di giocatori. Da soli: il livello 1 classico, 4 contro 4. */
export function eserciti(giocatori: number): { guardie: number; famiglia: number } {
  if (giocatori < 2) return { guardie: 4, famiglia: 4 };
  const guardie = REGOLE.guardieInCompagnia + REGOLE.guardiePerAmico * (giocatori - 2);
  return { guardie, famiglia: Math.max(giocatori, Math.round(guardie * REGOLE.famigliaPerGuardia)) };
}

export interface Livello {
  creature: Creatura[];
  guardie: Guardia[];
  colpi: Colpo[];
  festa: number; // il sound system: 1 intero, 0 smontato
  energia: number; // da 0 a 1: quanto è accesa la festa (cresce con i convertiti)
  esito: Esito;
  t: number;
  /** eventi del fotogramma, per suoni ed effetti: la grafica li legge e li svuota */
  eventi: { tipo: 'colpo' | 'conversione' | 'sparo'; x: number; z: number; variante?: number; chi?: Tipo; giocatore?: boolean; id?: string }[];
}

const VARIANTI = 3;

export interface Partecipante {
  id: string;
  tipo: Tipo;
}

/**
 * Livello 1 da soli: 2 dinosauri e 2 unicorni contro 4 guardie. In compagnia la battaglia si allarga (regola in
 * `eserciti`). Ogni giocatore guida la creatura che ha scelto; le altre le guida il gioco.
 */
export function nuovoLivello(chi: Tipo | Partecipante[], caso: () => number = Math.random): Livello {
  const giocatori: Partecipante[] = typeof chi === 'string' ? [{ id: 'io', tipo: chi }] : chi;
  const { guardie: ng, famiglia: n } = eserciti(giocatori.length);
  const tipi: Tipo[] = Array.from({ length: n }, (_, i) => (i % 2 ? 'unicorno' : 'dino'));
  const ids: string[] = Array(n).fill('');
  for (const g of giocatori) {
    let i = tipi.findIndex((t, k) => t === g.tipo && !ids[k]);
    if (i < 0) i = ids.findIndex((x) => !x);
    tipi[i] = g.tipo;
    ids[i] = g.id;
  }
  const creature: Creatura[] = tipi.map((tipo, i) => {
    // in fila a est del sound system, girati verso sud: la telecamera dietro di loro resta fuori dalle casse.
    // Con una famiglia grande, le file successive si dispongono attorno, a cerchio.
    const fila = Math.floor(i / 6);
    const j = i % 6;
    let x = 8.5 + (j % 2) * 2.2;
    let z = 3 - Math.floor(j / 2) * 2.6 + (j % 2) * 0.6;
    if (fila > 0) {
      const a = Math.PI / 2 + fila * 1.9;
      const r = Math.hypot(x, z);
      const a0 = Math.atan2(x, z) + a - Math.PI / 2;
      x = Math.sin(a0) * r;
      z = Math.cos(a0) * r;
    }
    return { tipo, x, z, dir: Math.PI, ricarica: 0, passo: i, inMoto: false, giocatore: ids[i] !== '', id: ids[i] };
  });
  // le guardie arrivano a squadre da due lati opposti: bisogna muoversi. Le squadre successive arrivano da lati
  // ruotati e un po' più lontane, quindi più tardi: la battaglia dura e cambia fronte.
  const guardie: Guardia[] = Array.from({ length: ng }, (_, i) => {
    const q = Math.floor(i / REGOLE.guardiePerSquadra);
    const m = i % REGOLE.guardiePerSquadra;
    const lato = (m % 2 ? Math.PI - 0.35 : 0.35) + q * 2.4;
    const k = Math.floor(m / 2);
    const a = lato + (k % 2 ? 0.28 : -0.28) * (1 + Math.floor(k / 2) * 0.6) + (caso() - 0.5) * 0.2;
    const r = REGOLE.partenzaGuardie + Math.floor(k / 2) * 3 + q * REGOLE.distanzaSquadre;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    return { x, z, dir: Math.atan2(-x, -z), conversione: 0, stato: 'marcia', variante: i % VARIANTI, passo: caso() * 6, posto: 0, colpitaDa: 9 };
  });
  return { creature, guardie, colpi: [], festa: 1, energia: 0, esito: 'gioco', t: 0, eventi: [] };
}

const distanza = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
const angolo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)); // fra -π e π

function giraVerso(c: { dir: number }, voluta: number, dt: number): void {
  const d = angolo(voluta - c.dir);
  const passo = REGOLE.giroCreatura * dt;
  c.dir = angolo(c.dir + Math.max(-passo, Math.min(passo, d)));
}

/** La guardia ancora da convertire più adatta da mirare: vicina e dentro il cono davanti. */
export function bersaglio(l: Livello, x: number, z: number, dir: number, cono = REGOLE.conoMira, max = REGOLE.distanzaMira): number {
  let migliore = -1;
  let punteggio = Infinity;
  l.guardie.forEach((g, i) => {
    if (g.stato === 'convertita') return;
    const d = distanza(x, z, g.x, g.z);
    if (d > max) return;
    const scarto = Math.abs(angolo(Math.atan2(g.x - x, g.z - z) - dir));
    if (scarto > cono) return;
    const p = d * (1 + scarto * 2);
    if (p < punteggio) {
      punteggio = p;
      migliore = i;
    }
  });
  return migliore;
}

function spara(l: Livello, c: Creatura): void {
  // il giocatore spara dritto davanti a sé, senza aiuti; gli aiutanti mirano la guardia che hanno davanti
  const i = c.giocatore ? -1 : bersaglio(l, c.x, c.z, c.dir);
  let dir = c.dir;
  if (i >= 0) dir = Math.atan2(l.guardie[i].x - c.x, l.guardie[i].z - c.z);
  const ox = Math.sin(c.dir) * 0.8;
  const oz = Math.cos(c.dir) * 0.8;
  l.colpi.push({
    tipo: c.tipo,
    x: c.x + ox,
    y: c.tipo === 'dino' ? 1.25 : 1.6, // escono dagli occhi
    z: c.z + oz,
    vx: Math.sin(dir) * REGOLE.velColpo,
    vz: Math.cos(dir) * REGOLE.velColpo,
    vita: REGOLE.vitaColpo,
    bersaglio: i,
    forza: c.giocatore ? REGOLE.conversionePerColpo : REGOLE.forzaAiutanti,
  });
  c.ricarica = c.giocatore ? REGOLE.cadenzaGiocatore : REGOLE.cadenzaAiutanti;
  l.eventi.push({ tipo: 'sparo', x: c.x, z: c.z, chi: c.tipo, giocatore: c.giocatore, id: c.id });
}

function muoviGiocatore(l: Livello, c: Creatura, k: Comandi, dt: number): void {
  const forza = Math.min(1, Math.hypot(k.mx, k.my));
  c.inMoto = forza > 0.12;
  if (c.inMoto) {
    // Guida "da dietro" (Leo): la telecamera sta sempre alle spalle della creatura, quindi la levetta parla alla
    // creatura, non al mondo. Su = avanti; destra = gira a destra (e intanto avanza); giù = indietreggia
    // continuando a guardare (e a sparare) avanti. Girare a destra, visto dall'alto, vuol dire direzione che cala.
    const ang = Math.atan2(k.mx, k.my); // 0 su, +π/2 destra, ±π giù
    if (Math.abs(ang) > Math.PI * 0.75) {
      const v = REGOLE.velCreatura * 0.55 * forza * dt;
      c.x -= Math.sin(c.dir) * v;
      c.z -= Math.cos(c.dir) * v;
    } else {
      const sterzo = Math.max(-1, Math.min(1, ang / (Math.PI / 2)));
      c.dir = angolo(c.dir - sterzo * REGOLE.sterzo * forza * dt);
      const v = REGOLE.velCreatura * forza * Math.max(0.35, Math.cos(ang)) * dt;
      c.x += Math.sin(c.dir) * v;
      c.z += Math.cos(c.dir) * v;
    }
  }
  // un solo comando: mentre si muove, spara
  if (c.inMoto && c.ricarica <= 0 && l.esito === 'gioco') spara(l, c);
}

function muoviAiutante(l: Livello, c: Creatura, indice: number, dt: number): void {
  // va verso la guardia più vicina, si ferma a distanza di tiro e spara; a festa salva, balla vicino al sound system
  let meta = -1;
  let dMin = Infinity;
  l.guardie.forEach((g, i) => {
    if (g.stato === 'convertita') return;
    const d = distanza(c.x, c.z, g.x, g.z);
    if (d < dMin) {
      dMin = d;
      meta = i;
    }
  });
  let tx: number, tz: number, fermoA: number;
  if (meta >= 0) {
    // difendono la festa: inseguono la guardia ma senza allontanarsi dal sound system
    const g = l.guardie[meta];
    const rg = Math.hypot(g.x, g.z);
    const lim = Math.min(1, REGOLE.difesaAiutanti / Math.max(rg, 0.01));
    tx = g.x * lim;
    tz = g.z * lim;
    fermoA = rg > REGOLE.difesaAiutanti ? 0.5 : REGOLE.distanzaAiutanti;
  } else {
    const a = indice * 1.6 + l.t * 0.3;
    tx = Math.sin(a) * (REGOLE.raggioSoundSystem + 1.5);
    tz = Math.cos(a) * (REGOLE.raggioSoundSystem + 1.5);
    fermoA = 0.5;
  }
  const d = distanza(c.x, c.z, tx, tz);
  c.inMoto = d > fermoA;
  // in cammino guarda dove va; fermo guarda la guardia
  const guarda = !c.inMoto && meta >= 0 ? Math.atan2(l.guardie[meta].x - c.x, l.guardie[meta].z - c.z) : Math.atan2(tx - c.x, tz - c.z);
  giraVerso(c, guarda, dt);
  if (c.inMoto) {
    const v = REGOLE.velCreatura * 0.7 * dt;
    c.x += Math.sin(c.dir) * v;
    c.z += Math.cos(c.dir) * v;
  }
  if (meta >= 0 && dMin < REGOLE.distanzaMira * 0.6 && c.ricarica <= 0 && l.esito === 'gioco') spara(l, c);
}

const FERMO: Comandi = { mx: 0, my: 0, dirCamera: 0 };

/**
 * Un passo del livello. dt in secondi.
 * comandi: quelli di un solo giocatore (da soli) oppure uno per giocatore, per id (in rete).
 */
export function aggiorna(l: Livello, comandi: Comandi | Record<string, Comandi>, dt: number): void {
  const singolo = 'mx' in comandi;
  l.t += dt;
  const R = REGOLE;

  l.creature.forEach((c, i) => {
    c.ricarica -= dt;
    if (c.giocatore) muoviGiocatore(l, c, singolo ? (comandi as Comandi) : ((comandi as Record<string, Comandi>)[c.id] ?? FERMO), dt);
    else muoviAiutante(l, c, i, dt);
    // restano nell'arena e non entrano nel sound system
    const r = Math.hypot(c.x, c.z);
    if (r > R.raggioArena) {
      c.x *= R.raggioArena / r;
      c.z *= R.raggioArena / r;
    } else if (r < R.raggioSoundSystem) {
      const s = R.raggioSoundSystem / Math.max(r, 0.01);
      c.x *= s;
      c.z *= s;
    }
    if (c.inMoto) c.passo += dt * 9;
  });

  // la famiglia non si ammucchia: gli aiutanti si scostano (il giocatore no, così i comandi restano precisi)
  for (const a of l.creature) {
    if (a.giocatore) continue;
    for (const b of l.creature) {
      if (a === b) continue;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const d = Math.hypot(dx, dz);
      const min = b.giocatore ? 3 : 2;
      if (d < min && d > 1e-4) {
        a.x += (dx / d) * (min - d) * 0.5;
        a.z += (dz / d) * (min - d) * 0.5;
      }
    }
  }

  // le guardie marciano sul sound system e lo smontano; le convertite vanno a ballare
  let smontano = 0;
  for (const g of l.guardie) {
    g.colpitaDa += dt;
    const d = Math.hypot(g.x, g.z);
    if (g.stato === 'convertita') {
      const r = (R.raggioFesta[0] + R.raggioFesta[1]) / 2;
      const tx = Math.sin(g.posto) * r;
      const tz = Math.cos(g.posto) * r;
      const dd = distanza(g.x, g.z, tx, tz);
      if (dd > 0.3) {
        g.dir = Math.atan2(tx - g.x, tz - g.z);
        const v = Math.min(dd, 3.2 * dt);
        g.x += Math.sin(g.dir) * v;
        g.z += Math.cos(g.dir) * v;
      } else {
        g.dir = Math.atan2(-g.x, -g.z); // balla guardando il sound system
      }
      g.passo += dt * 6;
      continue;
    }
    g.dir = Math.atan2(-g.x, -g.z);
    if (d > R.raggioSmonta) {
      g.stato = 'marcia';
      const v = Math.min(d - R.raggioSmonta, R.velGuardia * dt);
      g.x += Math.sin(g.dir) * v;
      g.z += Math.cos(g.dir) * v;
      g.passo += dt * 5;
    } else {
      g.stato = 'smonta';
      g.passo += dt * 8;
      smontano++;
    }
  }
  // la festa si perde in base alla quota di guardie al sound system, non al loro numero: 4 guardie su 40 smontano
  // quanto 1 su 4 da soli. Così una battaglia grande non finisce in pochi secondi.
  if (l.esito === 'gioco') l.festa = Math.max(0, l.festa - (smontano * 4 / l.guardie.length) * R.smontaAlSecondo * dt);

  // i colpi volano, con una leggera curva verso il bersaglio; quando toccano una guardia la convertono un po'
  for (const c of l.colpi) {
    c.vita -= dt;
    const g = c.bersaglio >= 0 ? l.guardie[c.bersaglio] : null;
    if (g && g.stato !== 'convertita') {
      const voluta = Math.atan2(g.x - c.x, g.z - c.z);
      const attuale = Math.atan2(c.vx, c.vz);
      const nuova = attuale + Math.max(-4 * dt, Math.min(4 * dt, angolo(voluta - attuale)));
      c.vx = Math.sin(nuova) * R.velColpo;
      c.vz = Math.cos(nuova) * R.velColpo;
    }
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    for (const [i, gg] of l.guardie.entries()) {
      if (gg.stato === 'convertita' || distanza(c.x, c.z, gg.x, gg.z) > R.raggioColpo) continue;
      c.vita = 0;
      gg.conversione = Math.min(1, gg.conversione + c.forza);
      gg.colpitaDa = 0;
      l.eventi.push({ tipo: 'colpo', x: gg.x, z: gg.z });
      if (gg.conversione >= 1 - 1e-6) {
        gg.stato = 'convertita';
        const convertite = l.guardie.filter((x) => x.stato === 'convertita').length;
        gg.posto = Math.PI * 0.25 + (convertite - 1) * ((Math.PI * 2) / l.guardie.length) + i * 0.1;
        l.eventi.push({ tipo: 'conversione', x: gg.x, z: gg.z, variante: gg.variante });
      }
      break;
    }
  }
  l.colpi = l.colpi.filter((c) => c.vita > 0);

  const convertite = l.guardie.filter((g) => g.stato === 'convertita').length;
  l.energia = convertite / l.guardie.length;
  if (l.esito === 'gioco') {
    if (convertite === l.guardie.length) l.esito = 'vittoria';
    else if (l.festa <= 0) l.esito = 'sconfitta';
  }
}

/** La creatura di un giocatore (per id); senza id, la prima guidata da una persona. */
export function giocatore(l: Livello, id?: string): Creatura {
  return (id !== undefined && l.creature.find((c) => c.id === id)) || l.creature.find((c) => c.giocatore)!;
}
