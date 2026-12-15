// Nucleo del gioco: la simulazione degli eserciti.
// Regola dell'architettura: qui non si importa niente di Three.js, del DOM, dell'input o della rete.
// Così lo stesso codice gira da solo, come host nel multigiocatore e nei test.

/** Numeri da tarare, con il motivo. */
export const TUNE = {
  /** Raggio del cerchio dove le guardie si fermano attorno al sound system (metri). */
  raggioAssedio: 14,
  /** Le guardie partono da questo raggio in su; l'anello si allarga con il loro numero (raggioPartenza). */
  raggioPartenzaMin: 40,
  /** Velocità di marcia (metri al secondo). */
  velocitaMarcia: 2.2,
  /** Quota della famiglia rispetto alle guardie: nella prova serve solo a riempire la scena. */
  quotaFamiglia: 0.25,
};

/**
 * Un esercito come "struttura di array": un array per proprietà invece di un oggetto per creatura.
 * Con migliaia di creature è molto più veloce da scorrere e si spedisce in rete così com'è.
 */
export class Esercito {
  readonly max: number;
  count = 0;
  x: Float32Array;
  z: Float32Array;
  y: Float32Array;
  direzione: Float32Array;
  fase: Float32Array;
  private seed = 1;

  constructor(max: number) {
    this.max = max;
    this.x = new Float32Array(max);
    this.z = new Float32Array(max);
    this.y = new Float32Array(max);
    this.direzione = new Float32Array(max);
    this.fase = new Float32Array(max);
  }

  /** Generatore pseudo-casuale con seme fisso: la stessa prova dà sempre la stessa scena. */
  private caso(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  /** Porta l'esercito a n creature, disposte su un anello fra rMin e rMax. */
  imposta(n: number, rMin: number, rMax: number, seed: number): void {
    this.seed = seed;
    this.count = Math.min(n, this.max);
    for (let i = 0; i < this.count; i++) {
      const a = this.caso() * Math.PI * 2;
      const r = rMin + Math.sqrt(this.caso()) * (rMax - rMin);
      this.x[i] = Math.cos(a) * r;
      this.z[i] = Math.sin(a) * r;
      this.fase[i] = this.caso() * Math.PI * 2;
      this.direzione[i] = Math.atan2(-this.x[i], -this.z[i]);
    }
  }
}

/** Le guardie marciano verso il sound system (al centro) e si fermano sull'anello d'assedio. */
export function aggiornaGuardie(g: Esercito, dt: number, t: number): void {
  const v = TUNE.velocitaMarcia * dt;
  const r0 = TUNE.raggioAssedio;
  for (let i = 0; i < g.count; i++) {
    const x = g.x[i];
    const z = g.z[i];
    const d = Math.hypot(x, z);
    if (d > r0) {
      const k = Math.min(v, d - r0) / d;
      g.x[i] = x - x * k;
      g.z[i] = z - z * k;
      // passo di marcia: un piccolo saltello regolare
      g.y[i] = Math.abs(Math.sin(t * 6 + g.fase[i])) * 0.12;
    } else {
      g.y[i] = 0;
    }
    g.direzione[i] = Math.atan2(-g.x[i], -g.z[i]);
  }
}

/** La famiglia balla attorno al sound system: saltelli a tempo e una lenta rotazione. */
export function aggiornaFamiglia(f: Esercito, dt: number, t: number): void {
  const giro = 0.15 * dt;
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  for (let i = 0; i < f.count; i++) {
    const x = f.x[i];
    const z = f.z[i];
    f.x[i] = x * c - z * s;
    f.z[i] = x * s + z * c;
    f.y[i] = Math.abs(Math.sin(t * 4.2 + f.fase[i])) * 0.5;
    f.direzione[i] = Math.atan2(f.x[i], f.z[i]) + Math.PI / 2;
  }
}

/** Raggio di partenza delle guardie: cresce con il loro numero. */
export function raggioPartenza(n: number): number {
  return TUNE.raggioPartenzaMin + Math.sqrt(n) * 1.6;
}
