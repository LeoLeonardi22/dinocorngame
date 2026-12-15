// Regole della prova di volo, senza grafica (Leo, 2026-12-15): si pilota il DinoCorn alato con un dito, sopra
// un'orda di guardie che marcia verso il sound system, e si spara un arcobaleno che converte tutte le guardie nel
// punto in cui tocca terra. Stesso comando unico del livello 1: tenendo premuto si guida e si spara insieme.
//
// Guida (decisa da Leo, 2026-12-15): vola sempre in avanti; destra e sinistra virano; dito su =
// picchiata (scende e accelera), dito giù = risale. Assi come nel livello 1: x a destra, z avanti, y in alto;
// "dir" guarda verso (sin dir, cos dir). Il sound system sta in (0, 0).
// Le guardie stanno in array piatti (Float32Array): sono centinaia, e così costano poco anche sul telefono.

export const VOLO = {
  raggioArena: 95, // oltre, l'alato vira da solo verso il centro
  quotaMin: 5,
  quotaMax: 26,
  quotaInizio: 16,
  velCrociera: 13,
  velPicchiata: 21, // con il dito tutto su
  velSalita: 9, // con il dito tutto giù
  virata: 1.5, // radianti al secondo con il dito tutto a destra o a sinistra
  salitaAlSecondo: 9, // metri al secondo di quota, su o giù
  // arcobaleno: tocca terra davanti all'alato; più si vola bassi, più è vicino e stretto
  avantiPerQuota: 1.25,
  raggioImpatto: (quota: number) => 4 + quota * 0.25,
  conversioneAlSecondo: 3.5, // dentro il raggio una guardia si converte in meno di mezzo secondo
  // orda
  ondate: [70, 110, 170, 250], // guardie per ondata (proposta: crescono di circa una volta e mezza)
  pausaOndate: 18, // secondi fra l'inizio di un'ondata e la successiva
  partenza: 80, // a che distanza dal sound system compaiono
  velGuardia: 2.3,
  raggioSmonta: 6.2,
  smontaPerGuardia: 0.0015, // festa tolta al secondo da ogni guardia al sound system
  raggioFesta: [12, 34] as const, // dove ballano le convertite
};

export type EsitoVolo = 'gioco' | 'vittoria' | 'sconfitta';
export const MARCIA = 0;
export const SMONTA = 1;
export const CONVERTITA = 2;

export interface Alato {
  x: number;
  y: number;
  z: number;
  dir: number;
  vel: number;
  virata: number; // -1..1, per inclinare le ali nel disegno
  salita: number; // -1..1, per inclinare il muso
  spara: boolean;
  // dove tocca terra l'arcobaleno
  bx: number;
  bz: number;
  raggio: number;
}

export interface Orda {
  n: number; // quante guardie sono già entrate in campo
  x: Float32Array;
  z: Float32Array;
  dir: Float32Array;
  conv: Float32Array; // 0..1
  stato: Uint8Array;
  variante: Uint8Array;
  posto: Float32Array; // angolo del posto nella festa
  distFesta: Float32Array;
  passo: Float32Array;
}

export interface Volo {
  alato: Alato;
  orda: Orda;
  totale: number;
  ondata: number; // quante ondate sono partite
  convertite: number;
  festa: number;
  energia: number;
  esito: EsitoVolo;
  t: number;
  eventi: { tipo: 'conversione'; x: number; z: number }[];
}

export interface ComandiVolo {
  mx: number; // -1..1 destra
  my: number; // -1..1 su
}

export function nuovoVolo(caso: () => number = Math.random): Volo {
  const totale = VOLO.ondate.reduce((a, b) => a + b, 0);
  const orda: Orda = {
    n: 0,
    x: new Float32Array(totale),
    z: new Float32Array(totale),
    dir: new Float32Array(totale),
    conv: new Float32Array(totale),
    stato: new Uint8Array(totale),
    variante: new Uint8Array(totale),
    posto: new Float32Array(totale),
    distFesta: new Float32Array(totale),
    passo: new Float32Array(totale),
  };
  for (let i = 0; i < totale; i++) {
    orda.variante[i] = i % 3;
    orda.posto[i] = caso() * Math.PI * 2;
    orda.distFesta[i] = VOLO.raggioFesta[0] + caso() * (VOLO.raggioFesta[1] - VOLO.raggioFesta[0]);
    orda.passo[i] = caso() * 6;
  }
  const alato: Alato = { x: 30, y: VOLO.quotaInizio, z: -40, dir: 0, vel: VOLO.velCrociera, virata: 0, salita: 0, spara: false, bx: 0, bz: 0, raggio: 0 };
  const v: Volo = { alato, orda, totale, ondata: 0, convertite: 0, festa: 1, energia: 0, esito: 'gioco', t: 0, eventi: [] };
  lanciaOndata(v, caso);
  return v;
}

/** Un'ondata entra in campo: due o tre gruppi fitti da lati diversi, così si vedono "fiumi" di guardie. */
function lanciaOndata(v: Volo, caso: () => number): void {
  const quante = VOLO.ondate[v.ondata];
  if (quante === undefined) return;
  const gruppi = 2 + (v.ondata % 2);
  const base = caso() * Math.PI * 2;
  const o = v.orda;
  for (let k = 0; k < quante; k++) {
    const i = o.n++;
    const g = k % gruppi;
    const a = base + (g / gruppi) * Math.PI * 2 + (caso() - 0.5) * 0.35;
    const r = VOLO.partenza + caso() * 18;
    o.x[i] = Math.sin(a) * r;
    o.z[i] = Math.cos(a) * r;
    o.dir[i] = Math.atan2(-o.x[i], -o.z[i]);
  }
  v.ondata++;
}

const angolo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function aggiornaVolo(v: Volo, k: ComandiVolo, dt: number, caso: () => number = Math.random): void {
  v.t += dt;
  v.eventi.length = 0;
  const a = v.alato;
  const forza = Math.min(1, Math.hypot(k.mx, k.my));
  a.spara = forza > 0.12 && v.esito === 'gioco';

  // guida: virata e quota dal dito; senza dito torna dritto e in crociera
  const mx = a.spara ? k.mx : 0;
  const my = a.spara ? k.my : 0;
  let gira = -mx * VOLO.virata; // destra = direzione che cala, come a terra
  const r = Math.hypot(a.x, a.z);
  if (r > VOLO.raggioArena) {
    // al bordo vira da solo verso il centro
    const verso = angolo(Math.atan2(-a.x, -a.z) - a.dir);
    gira = Math.sign(verso) * VOLO.virata;
  }
  a.dir = angolo(a.dir + gira * dt);
  a.virata += (Math.max(-1, Math.min(1, -gira / VOLO.virata)) - a.virata) * Math.min(1, dt * 4);
  a.y = Math.max(VOLO.quotaMin, Math.min(VOLO.quotaMax, a.y - my * VOLO.salitaAlSecondo * dt));
  a.salita += (-my - a.salita) * Math.min(1, dt * 4);
  const velVoluta = my > 0 ? VOLO.velCrociera + (VOLO.velPicchiata - VOLO.velCrociera) * my : VOLO.velCrociera + (VOLO.velSalita - VOLO.velCrociera) * -my;
  a.vel += (velVoluta - a.vel) * Math.min(1, dt * 2);
  a.x += Math.sin(a.dir) * a.vel * dt;
  a.z += Math.cos(a.dir) * a.vel * dt;

  // l'arcobaleno tocca terra davanti
  const avanti = a.y * VOLO.avantiPerQuota;
  a.bx = a.x + Math.sin(a.dir) * avanti;
  a.bz = a.z + Math.cos(a.dir) * avanti;
  a.raggio = VOLO.raggioImpatto(a.y);

  // ondate a tempo
  if (v.ondata < VOLO.ondate.length && v.t >= v.ondata * VOLO.pausaOndate) lanciaOndata(v, caso);

  const o = v.orda;
  let smontano = 0;
  const r2 = a.raggio * a.raggio;
  for (let i = 0; i < o.n; i++) {
    if (o.stato[i] === CONVERTITA) {
      // vanno a ballare attorno alla festa
      const tx = Math.sin(o.posto[i]) * o.distFesta[i];
      const tz = Math.cos(o.posto[i]) * o.distFesta[i];
      const dx = tx - o.x[i];
      const dz = tz - o.z[i];
      const d = Math.hypot(dx, dz);
      if (d > 0.4) {
        const p = Math.min(d, 4 * dt);
        o.x[i] += (dx / d) * p;
        o.z[i] += (dz / d) * p;
        o.dir[i] = Math.atan2(dx, dz);
      } else o.dir[i] = Math.atan2(-o.x[i], -o.z[i]);
      o.passo[i] += dt * 7;
      continue;
    }
    // colpite dall'arcobaleno
    if (a.spara) {
      const dx = o.x[i] - a.bx;
      const dz = o.z[i] - a.bz;
      if (dx * dx + dz * dz < r2) {
        o.conv[i] += VOLO.conversioneAlSecondo * dt;
        if (o.conv[i] >= 1) {
          o.stato[i] = CONVERTITA;
          v.convertite++;
          v.eventi.push({ tipo: 'conversione', x: o.x[i], z: o.z[i] });
          continue;
        }
      }
    }
    const d = Math.hypot(o.x[i], o.z[i]);
    if (d > VOLO.raggioSmonta) {
      const p = Math.min(d - VOLO.raggioSmonta, VOLO.velGuardia * dt);
      o.x[i] -= (o.x[i] / d) * p;
      o.z[i] -= (o.z[i] / d) * p;
      o.stato[i] = MARCIA;
      o.passo[i] += dt * 5;
    } else {
      o.stato[i] = SMONTA;
      o.passo[i] += dt * 8;
      smontano++;
    }
    o.dir[i] = Math.atan2(-o.x[i], -o.z[i]);
  }
  if (v.esito === 'gioco') v.festa = Math.max(0, v.festa - smontano * VOLO.smontaPerGuardia * dt);
  v.energia = v.convertite / v.totale;
  if (v.esito === 'gioco') {
    if (v.convertite === v.totale) v.esito = 'vittoria';
    else if (v.festa <= 0) v.esito = 'sconfitta';
  }
}

/** Per i test: un pilota automatico che punta l'arcobaleno sulla guardia più vicina al sound system. */
export function pilotaVolo(v: Volo): ComandiVolo {
  const a = v.alato;
  const o = v.orda;
  let meglio = -1;
  let dm = Infinity;
  for (let i = 0; i < o.n; i++) {
    if (o.stato[i] === CONVERTITA) continue;
    const d = Math.hypot(o.x[i], o.z[i]) + Math.hypot(o.x[i] - a.x, o.z[i] - a.z) * 0.5;
    if (d < dm) {
      dm = d;
      meglio = i;
    }
  }
  if (meglio < 0) return { mx: 0, my: 0 };
  // punta il punto d'impatto sulla guardia: gira verso di lei, e scende se è vicina
  const vx = o.x[meglio] - a.x;
  const vz = o.z[meglio] - a.z;
  const scarto = angolo(Math.atan2(vx, vz) - a.dir);
  const dist = Math.hypot(vx, vz);
  const voluta = Math.max(VOLO.quotaMin + 2, Math.min(VOLO.quotaMax - 4, dist / VOLO.avantiPerQuota));
  const my = Math.max(-1, Math.min(1, (a.y - voluta) * 0.25));
  // troppo vicino e di lato: si allontana dritto per prendere la rincorsa, invece di girarle attorno per sempre
  const mx = dist < 22 && Math.abs(scarto) > 0.6 ? 0 : Math.max(-1, Math.min(1, -scarto * 2));
  return { mx, my: Math.abs(my) < 0.15 ? 0.15 : my };
}
