// La partita in rete: l'host simula, gli ospiti ricevono. Due modi a confronto:
// - "condiviso": l'host spedisce solo il tempo e il numero di guardie; ogni browser calcola le posizioni da sé
//   (possibile perché la marcia è deterministica, vedi aggiornaGuardie nel nucleo).
// - "completo": l'host spedisce anche la posizione di ogni guardia, compressa in 4 byte (x e z al sedicesimo di metro).
// Il confronto dice quanti dati servono nei due casi: è la domanda della prova di rete.

import type { Esercito } from '../nucleo/esercito';
import type { Collegamento, Trasporto } from './trasporto';

export type Modo = 'condiviso' | 'completo';

const TEMPO = 1;
const POSIZIONI = 2;
const PING = 3;
const PONG = 4;
/** Aggiornamenti al secondo spediti dall'host. */
export const INVII_AL_SECONDO = 10;
/** Guardie per messaggio nel modo completo: 4.000 × 4 byte = 16 kB, la misura sicura per un messaggio WebRTC. */
const PER_MESSAGGIO = 4000;
const SCALA = 16;

export class Partita {
  readonly host: boolean;
  readonly modo: Modo;
  private t: Trasporto;
  private ospiti = new Map<string, Collegamento>();
  private host_: Collegamento | null = null;
  private attesa = 0;
  private uscitiFinestra = 0;
  private entratiFinestra = 0;
  private finestra = 0;
  /** Dati al secondo, in kB, misurati sull'ultimo secondo. */
  kbUscita = 0;
  kbEntrata = 0;
  /** Andata e ritorno di un messaggio, in millisecondi. */
  ritardo = 0;
  /** Ospite: tempo di marcia e numero di guardie dell'host. */
  tHost = 0;
  nHost = -1;
  private ricevutoA = 0;
  posizioniArrivate = false;

  constructor(t: Trasporto, host: boolean, modo: Modo) {
    this.t = t;
    this.host = host;
    this.modo = modo;
    t.onCollegato = (c) => {
      if (host) this.ospiti.set(c.id, c);
      else this.host_ = c;
    };
    t.onScollegato = (id) => {
      this.ospiti.delete(id);
      if (this.host_?.id === id) this.host_ = null;
    };
    t.onMessaggio = (da, dati) => this.ricevi(da, dati);
  }

  get codice(): string {
    return this.t.codice;
  }

  /** Giocatori in partita, host compreso. */
  get giocatori(): number {
    return this.host ? 1 + this.ospiti.size : this.host_ ? 2 : 1;
  }

  get collegato(): boolean {
    return this.host ? this.ospiti.size > 0 : this.host_ !== null;
  }

  private invia(c: Collegamento, b: ArrayBuffer): void {
    c.invia(b);
    this.uscitiFinestra += b.byteLength;
  }

  /** Da chiamare a ogni fotogramma. L'host passa le guardie e il tempo di marcia; l'ospite riceve. */
  aggiorna(dt: number, guardie: Esercito, tMarcia: number): void {
    this.finestra += dt;
    if (this.finestra >= 1) {
      this.kbUscita = this.uscitiFinestra / 1024 / this.finestra;
      this.kbEntrata = this.entratiFinestra / 1024 / this.finestra;
      this.uscitiFinestra = this.entratiFinestra = 0;
      this.finestra = 0;
      // un ping al secondo verso ognuno
      const p = new ArrayBuffer(12);
      const v = new DataView(p);
      v.setUint8(0, PING);
      v.setFloat64(4, performance.now());
      if (this.host) for (const c of this.ospiti.values()) this.invia(c, p);
      else if (this.host_) this.invia(this.host_, p);
    }
    if (!this.host) return;
    this.attesa += dt;
    if (this.attesa < 1 / INVII_AL_SECONDO || this.ospiti.size === 0) return;
    this.attesa = 0;

    const tempo = new ArrayBuffer(20);
    const v = new DataView(tempo);
    v.setUint8(0, TEMPO);
    v.setUint32(4, guardie.count);
    v.setFloat64(12, tMarcia);
    for (const c of this.ospiti.values()) this.invia(c, tempo);

    if (this.modo !== 'completo') return;
    for (let da = 0; da < guardie.count; da += PER_MESSAGGIO) {
      const n = Math.min(PER_MESSAGGIO, guardie.count - da);
      const b = new ArrayBuffer(20 + n * 4);
      const h = new DataView(b);
      h.setUint8(0, POSIZIONI);
      h.setUint16(2, n);
      h.setUint32(4, guardie.count);
      h.setUint32(8, da);
      h.setFloat64(12, tMarcia);
      const xz = new Int16Array(b, 20, n * 2);
      for (let i = 0; i < n; i++) {
        xz[i * 2] = Math.round(guardie.x[da + i] * SCALA);
        xz[i * 2 + 1] = Math.round(guardie.z[da + i] * SCALA);
      }
      for (const c of this.ospiti.values()) this.invia(c, b);
    }
  }

  /** Ospite: le posizioni arrivate vengono scritte qui, se il modo è "completo". */
  private destinazione: Esercito | null = null;
  ricevaIn(g: Esercito): void {
    this.destinazione = g;
  }

  /** Ospite: tempo di marcia stimato adesso (quello dell'host più il tempo passato dall'ultimo arrivo). */
  tMarciaStimato(): number {
    return this.tHost + (performance.now() - this.ricevutoA) / 1000;
  }

  private ricevi(da: string, b: ArrayBuffer): void {
    this.entratiFinestra += b.byteLength;
    const v = new DataView(b);
    const tipo = v.getUint8(0);
    if (tipo === PING) {
      const r = b.slice(0);
      new DataView(r).setUint8(0, PONG);
      const c = this.host ? this.ospiti.get(da) : this.host_;
      if (c) this.invia(c, r);
    } else if (tipo === PONG) {
      this.ritardo = performance.now() - v.getFloat64(4);
    } else if (tipo === TEMPO) {
      this.nHost = v.getUint32(4);
      this.tHost = v.getFloat64(12);
      this.ricevutoA = performance.now();
    } else if (tipo === POSIZIONI && this.destinazione) {
      const n = v.getUint16(2);
      const totale = v.getUint32(4);
      const da0 = v.getUint32(8);
      const g = this.destinazione;
      if (g.count !== totale) return; // l'esercito locale si sta ancora adeguando al numero dell'host
      const xz = new Int16Array(b, 20, n * 2);
      for (let i = 0; i < n; i++) {
        g.x[da0 + i] = xz[i * 2] / SCALA;
        g.z[da0 + i] = xz[i * 2 + 1] / SCALA;
      }
      this.posizioniArrivate = true;
    }
  }
}
