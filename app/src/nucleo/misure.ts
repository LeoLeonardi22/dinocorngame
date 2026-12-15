// Misure delle prestazioni, con le soglie di docs/tecnica/PRESTAZIONI.md.
// Nessuna dipendenza dal browser: riceve i tempi dei fotogrammi e calcola.

/** Un fotogramma "regge" se dura al massimo 1/30 di secondo (soglia minima di Orbita). */
export const SOGLIA_MS = 1000 / 30;
/** Quota di fotogrammi che deve reggere. */
export const QUOTA_MINIMA = 0.95;

export class Misure {
  private tempi: Float32Array;
  private i = 0;
  private pieni = 0;

  constructor(finestra = 240) {
    this.tempi = new Float32Array(finestra);
  }

  aggiungi(ms: number): void {
    this.tempi[this.i] = ms;
    this.i = (this.i + 1) % this.tempi.length;
    this.pieni = Math.min(this.pieni + 1, this.tempi.length);
  }

  azzera(): void {
    this.i = 0;
    this.pieni = 0;
  }

  get campioni(): number {
    return this.pieni;
  }

  /** Fotogrammi al secondo medi nella finestra. */
  fpsMedi(): number {
    if (!this.pieni) return 0;
    let somma = 0;
    for (let k = 0; k < this.pieni; k++) somma += this.tempi[k];
    return 1000 / (somma / this.pieni);
  }

  /** Quota di fotogrammi che reggono i 30 fps (da 0 a 1). */
  quotaSopraSoglia(): number {
    if (!this.pieni) return 0;
    let ok = 0;
    for (let k = 0; k < this.pieni; k++) if (this.tempi[k] <= SOGLIA_MS) ok++;
    return ok / this.pieni;
  }

  regge(): boolean {
    return this.quotaSopraSoglia() >= QUOTA_MINIMA;
  }
}
