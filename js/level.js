/*
  LEVEL – genera ogni livello da REGOLE, non da liste scritte a mano.
  È il cuore dell'idea "generativa": il livello 37 non l'ha disegnato
  nessuno, viene fuori dalle stesse formule del livello 1.
*/
import { CONFIG } from './config.js';

export const Level = {
  guardCount(n) {
    const { startGuards, guardGrowth } = CONFIG.levels;
    return Math.round(startGuards * Math.pow(guardGrowth, n - 1));
  },

  availableGuardKinds(n) {
    return Object.keys(CONFIG.guards).filter((k) => CONFIG.guards[k].fromLevel <= n);
  },

  // Le tipologie più semplici restano la maggioranza: pesi 1, 1/2, 1/3…
  pickGuardKind(n) {
    const kinds = this.availableGuardKinds(n);
    const weights = kinds.map((_, i) => 1 / (i + 1));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < kinds.length; i++) { r -= weights[i]; if (r <= 0) return kinds[i]; }
    return kinds[0];
  },

  // Le guardie entrano da un punto a caso sul bordo dell'arena
  spawnPoint() {
    const a = Math.random() * Math.PI * 2;
    const r = 75 + Math.random() * 20; // appena oltre l'orizzonte della festa
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  },

  /*
    Chi arriva a dare man forte all'inizio del livello n (n ≥ 2).
    Ipotesi: i DinoCorn alati sono la forma più alta, arrivano ogni 3 livelli;
    negli altri livelli arriva un piccolo, alternando dino e pony.
  */
  newFamilyKind(n) {
    if (n % 3 === 0) return 'dinocorn';
    return n % 2 === 0 ? 'pony' : 'dino';
  },
};
