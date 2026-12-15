// La sala d'attesa e la partita del livello 1 in rete.
// Chi apre la partita ("host") fa girare il gioco vero; gli amici mandano solo i loro comandi e ricevono lo stato.
// Con al massimo 6 giocatori, una decina di creature e qualche colpo, lo stato pesa pochi kB: si può spedire intero.
//
// Regole della sala (proposte a Leo il 2026-12-15, opzioni consigliate):
// - 3 minuti e mezzo per entrare e scegliere la creatura; l'host può far partire prima con "Si parte";
// - chi arriva a partita iniziata aspetta la prossima;
// - se l'host esce, la partita finisce per tutti.

import type { Comandi, Livello, Tipo } from '../nucleo/livello';
import { MAX_OSPITI, type Collegamento, type Trasporto } from './trasporto';

export const SECONDI_PER_ENTRARE = 210; // 3 minuti e mezzo (Leo, 2026-12-15): 60 s erano troppo pochi
export const STATI_AL_SECONDO = 15;

export interface Posto {
  id: string;
  tipo: Tipo | null; // null = non ha ancora scelto
  host: boolean;
  nome: string;
}

/** Messaggi fra i browser: piccoli oggetti JSON. */
type Messaggio =
  | { m: 'ciao'; nome: string }
  | { m: 'scelta'; tipo: Tipo }
  | { m: 'comandi'; mx: number; my: number; dc: number }
  | { m: 'sala'; posti: Posto[]; restano: number; tuo: string }
  | { m: 'via'; posti: Posto[] }
  | { m: 'stato'; l: Compatto }
  | { m: 'attendi' }
  | { m: 'ancora' }
  | { m: 'ping'; t: number }
  | { m: 'pong'; t: number };

const codifica = new TextEncoder();
const decodifica = new TextDecoder();
const impacchetta = (x: Messaggio) => codifica.encode(JSON.stringify(x)).buffer as ArrayBuffer;

export type Fase = 'sala' | 'gioco';

/** Arrotonda i numeri dello stato prima di spedirlo: centimetri e centesimi bastano e il messaggio pesa la metà. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const TIPI = ['dino', 'unicorno'] as const;
const STATI = ['marcia', 'smonta', 'convertita'] as const;

/**
 * Lo stato in forma compatta: ogni figura è una fila di numeri invece di un oggetto con i nomi dei campi.
 * Con le battaglie grandi (fino a 40 guardie e 20 creature) i nomi ripetuti pesavano più dei numeri.
 */
type Compatto = { c: unknown[][]; g: number[][]; k: number[][]; f: number; e: number; s: string; t: number; v: Livello['eventi'] };
function comprimi(l: Livello): Compatto {
  return {
    c: l.creature.map((c) => [TIPI.indexOf(c.tipo), r2(c.x), r2(c.z), r2(c.dir), r2(c.ricarica), r2(c.passo), c.inMoto ? 1 : 0, c.id]),
    g: l.guardie.map((g) => [r2(g.x), r2(g.z), r2(g.dir), r2(g.conversione), STATI.indexOf(g.stato), g.variante, r2(g.passo), r2(g.posto), r2(Math.min(g.colpitaDa, 9))]),
    k: l.colpi.map((k) => [TIPI.indexOf(k.tipo), r2(k.x), r2(k.y), r2(k.z), r2(k.vx), r2(k.vz), r2(k.vita), k.bersaglio, k.forza]),
    f: Math.round(l.festa * 1000) / 1000,
    e: r2(l.energia),
    s: l.esito,
    t: r2(l.t),
    v: l.eventi.map((e) => ({ ...e, x: r2(e.x), z: r2(e.z) })),
  };
}
function espandi(p: Compatto): Livello {
  return {
    creature: p.c.map(([t, x, z, dir, ricarica, passo, m, id]) => ({
      tipo: TIPI[t as number], x: x as number, z: z as number, dir: dir as number, ricarica: ricarica as number,
      passo: passo as number, inMoto: m === 1, giocatore: id !== '', id: id as string,
    })),
    guardie: p.g.map(([x, z, dir, conversione, st, variante, passo, posto, colpitaDa]) => ({ x, z, dir, conversione, stato: STATI[st], variante, passo, posto, colpitaDa })),
    colpi: p.k.map(([t, x, y, z, vx, vz, vita, bersaglio, forza]) => ({ tipo: TIPI[t], x, y, z, vx, vz, vita, bersaglio, forza })),
    festa: p.f,
    energia: p.e,
    esito: p.s as Livello['esito'],
    t: p.t,
    eventi: p.v,
  };
}

export class Sala {
  readonly host: boolean;
  /** il mio id nella sala */
  io = '';
  posti: Posto[] = [];
  fase: Fase = 'sala';
  /** momento (performance.now) in cui scade il tempo per entrare */
  scadenza = 0;
  /** comandi arrivati dagli amici (solo host), per id */
  readonly comandi: Record<string, Comandi> = {};
  /** ultimo stato ricevuto (solo ospite) */
  statoRicevuto: Livello | null = null;
  ritardo = 0;
  kbAlSecondo = 0;
  private byteFinestra = 0;
  private inizioFinestra = performance.now();

  onSala: () => void = () => {};
  onVia: (posti: Posto[]) => void = () => {};
  onAttendi: () => void = () => {};
  onHostUscito: () => void = () => {};

  private amici = new Map<string, Collegamento>();
  private versoHost: Collegamento | null = null;
  private ultimoInvio = 0;
  private ultimaRisposta = performance.now();
  private nomi = new Map<string, string>(); // anche di chi aspetta la prossima partita
  private eventiInAttesa: Livello['eventi'] = [];
  /** ospite: la creatura toccata, anche prima che il collegamento con l'host sia pronto */
  private sceltaVoluta: Tipo | null = null;
  /** ospite: l'host ha risposto almeno una volta (sala o attesa). L'host è sempre collegato. */
  collegato = false;
  onErrore: (tipo: string) => void = () => {};

  constructor(private t: Trasporto, host: boolean, private nome: string) {
    this.host = host;
    this.collegato = host;
    t.onErrore = (tipo) => this.onErrore(tipo);
    if (host) {
      this.io = 'host';
      this.posti = [{ id: this.io, tipo: null, host: true, nome }];
      this.scadenza = performance.now() + SECONDI_PER_ENTRARE * 1000;
    }
    t.onCollegato = (c) => {
      if (!host) {
        this.versoHost = c;
        this.ultimaRisposta = performance.now();
        c.invia(impacchetta({ m: 'ciao', nome: this.nome }));
        if (this.sceltaVoluta) c.invia(impacchetta({ m: 'scelta', tipo: this.sceltaVoluta }));
        return;
      }
      if (this.fase === 'gioco' || this.posti.length > MAX_OSPITI) {
        // a partita iniziata si aspetta la prossima
        c.invia(impacchetta({ m: 'attendi' }));
        this.amici.set(c.id, c);
        return;
      }
      this.amici.set(c.id, c);
      this.posti.push({ id: c.id, tipo: null, host: false, nome: `Amico ${this.posti.length}` });
      this.mandaSala();
      this.onSala();
    };
    t.onScollegato = (id) => {
      if (!host) {
        if (id === this.versoHost?.id) {
          this.versoHost = null;
          this.onHostUscito();
        }
        return;
      }
      this.amici.delete(id);
      this.posti = this.posti.filter((p) => p.id !== id);
      delete this.comandi[id];
      if (this.fase === 'sala') this.mandaSala();
      this.onSala();
    };
    t.onMessaggio = (da, dati) => this.ricevi(da, JSON.parse(decodifica.decode(dati)) as Messaggio);
    if (!host) {
      // battito: un ping al secondo; se l'host non risponde per 5 secondi, è uscito (anche se la rete non lo dice)
      const battito = setInterval(() => {
        this.versoHost?.invia(impacchetta({ m: 'ping', t: performance.now() }));
        // (con la pagina nascosta il telefono rallenta i timer: si giudica solo a pagina visibile)
        if (this.versoHost && !document.hidden && performance.now() - this.ultimaRisposta > 5000) {
          clearInterval(battito);
          this.onHostUscito();
        }
      }, 1000);
    }
  }

  get codice(): string {
    return this.t.codice;
  }

  get secondiRimasti(): number {
    return Math.max(0, Math.ceil((this.scadenza - performance.now()) / 1000));
  }

  /** Scelgo la mia creatura (host o ospite). */
  scegli(tipo: Tipo): void {
    if (this.host) {
      this.posti.find((p) => p.id === this.io)!.tipo = tipo;
      this.mandaSala();
      this.onSala();
    } else {
      // si ricorda la scelta: se il collegamento non è ancora pronto, parte appena c'è
      this.sceltaVoluta = tipo;
      this.versoHost?.invia(impacchetta({ m: 'scelta', tipo }));
    }
  }

  /** Ospite: "di nuovo insieme". Chiede all'host di riaprire la sala nella stessa stanza, con gli stessi amici. */
  ancora(): void {
    if (this.host) this.riapri();
    else this.versoHost?.invia(impacchetta({ m: 'ancora' }));
  }

  /** Host: riapre la sala con un nuovo tempo per entrare (anche dopo una partita); chi aspettava entra ora. */
  riapri(): void {
    if (!this.host) return;
    this.fase = 'sala';
    this.scadenza = performance.now() + SECONDI_PER_ENTRARE * 1000;
    for (const id of this.amici.keys()) {
      if (!this.posti.some((p) => p.id === id) && this.posti.length <= MAX_OSPITI)
        this.posti.push({ id, tipo: null, host: false, nome: this.nomi.get(id) ?? `Amico ${this.posti.length}` });
    }
    this.mandaSala();
    this.onSala();
  }

  /** Host: si parte. Chi non ha scelto riceve una creatura a turno, così nessuno resta fuori. */
  parti(): Posto[] {
    let k = 0;
    for (const p of this.posti) if (!p.tipo) p.tipo = k++ % 2 ? 'unicorno' : 'dino';
    this.fase = 'gioco';
    for (const c of this.amici.values()) c.invia(impacchetta({ m: 'via', posti: this.posti }));
    return this.posti;
  }

  /** Host: spedisce lo stato agli amici, al massimo STATI_AL_SECONDO volte al secondo. */
  mandaStato(l: Livello): void {
    // gli eventi (colpi, conversioni) si accumulano fra un invio e l'altro, così gli amici vedono ogni scintilla
    this.eventiInAttesa.push(...l.eventi);
    const ora = performance.now();
    if (ora - this.ultimoInvio < 1000 / STATI_AL_SECONDO) return;
    this.ultimoInvio = ora;
    const dati = impacchetta({ m: 'stato', l: comprimi({ ...l, eventi: this.eventiInAttesa }) });
    this.eventiInAttesa = [];
    for (const [id, c] of this.amici) if (this.posti.some((p) => p.id === id)) c.invia(dati);
    this.conta(dati.byteLength * this.amici.size);
  }

  /** Ospite: manda i comandi all'host (circa 20 volte al secondo, o subito se cambiano molto). */
  mandaComandi(k: Comandi): void {
    const ora = performance.now();
    if (ora - this.ultimoInvio < 50) return;
    this.ultimoInvio = ora;
    const dati = impacchetta({ m: 'comandi', mx: Math.round(k.mx * 100) / 100, my: Math.round(k.my * 100) / 100, dc: Math.round(k.dirCamera * 1000) / 1000 });
    this.versoHost?.invia(dati);
    this.conta(dati.byteLength);
  }

  private conta(byte: number): void {
    this.byteFinestra += byte;
    const ora = performance.now();
    if (ora - this.inizioFinestra > 1000) {
      this.kbAlSecondo = this.byteFinestra / 1024 / ((ora - this.inizioFinestra) / 1000);
      this.byteFinestra = 0;
      this.inizioFinestra = ora;
    }
  }

  private mandaSala(): void {
    const restano = Math.max(0, this.scadenza - performance.now());
    for (const [id, c] of this.amici) c.invia(impacchetta({ m: 'sala', posti: this.posti, restano, tuo: id }));
  }

  private ricevi(da: string, x: Messaggio): void {
    if (!this.host) this.ultimaRisposta = performance.now(); // qualunque messaggio dell'host dice che c'è ancora
    switch (x.m) {
      case 'ciao': {
        const nome = pulisciNome(x.nome) || `Amico ${this.posti.length}`;
        this.nomi.set(da, nome);
        const p = this.posti.find((q) => q.id === da);
        if (p) {
          p.nome = nome;
          this.mandaSala();
          this.onSala();
        }
        break;
      }
      case 'scelta': {
        const p = this.posti.find((q) => q.id === da);
        if (p && this.fase === 'sala') {
          p.tipo = x.tipo;
          this.mandaSala();
          this.onSala();
        }
        break;
      }
      case 'comandi':
        this.comandi[da] = { mx: x.mx, my: x.my, dirCamera: x.dc };
        break;
      case 'sala':
        this.fase = 'sala';
        this.posti = x.posti;
        this.io = x.tuo;
        this.scadenza = performance.now() + x.restano;
        this.statoRicevuto = null;
        this.collegato = true;
        {
          const mio = this.posti.find((p) => p.id === this.io);
          if (this.sceltaVoluta && mio && mio.tipo !== this.sceltaVoluta) this.versoHost?.invia(impacchetta({ m: 'scelta', tipo: this.sceltaVoluta }));
        }
        this.onSala();
        break;
      case 'via':
        this.fase = 'gioco';
        this.posti = x.posti;
        this.onVia(x.posti);
        break;
      case 'stato':
        this.statoRicevuto = espandi(x.l);
        break;
      case 'attendi':
        this.collegato = true;
        this.onAttendi();
        break;
      case 'ancora':
        if (this.host && this.fase === 'gioco') this.riapri();
        break;
      case 'ping':
        this.amici.get(da)?.invia(impacchetta({ m: 'pong', t: x.t }));
        break;
      case 'pong':
        this.ritardo = performance.now() - x.t;
        this.ultimaRisposta = performance.now();
        break;
    }
  }
}

/** Nome mostrato sopra la creatura: corto e senza caratteri strani. */
export function pulisciNome(n: string): string {
  return n.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
}
