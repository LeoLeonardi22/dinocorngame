/*
  CONFIG – tutte le "manopole" del gioco in un posto solo.
  Regola d'oro: niente numeri magici sparsi nel codice.
  Per bilanciare il gioco modifichi solo questo file.
  Unità di misura: 1 unità ≈ 1 metro, velocità in metri al secondo.
*/
export const CONFIG = {
  world: { size: 600, partyRadius: 40, fogNear: 60, fogFar: 420 },

  colors: {
    sky: 0x1a0d33,
    sand: 0xc98b6b,
    mountain: 0x3a2357,
    crystal: 0x3ff2ff,
    guard: 0x24345f,
    guardSoft: 0xff4fd8, // colore verso cui sfuma una guardia mentre si "ammorbidisce"
    rainbow: [0xff4fd8, 0xff8a3d, 0xffe14f, 0xb6ff3b, 0x3ff2ff, 0x9b6bff],
  },

  /*
    FORME della famiglia: dal piccolo che saltella al DinoCorn alato.
    weapon: 'bolla' (proiettile), 'stella' (proiettile a stella), 'arcobaleno' (raggio continuo)
    fly: se true la creatura vola (Spazio sale, Shift scende)
  */
  forms: {
    dino: {
      name: 'Piccolo dino', speed: 7, jump: 6, fly: false,
      weapon: 'bolla', fireRate: 0.28, power: 1, camDist: 5, camHeight: 2.2, eyeHeight: 1.1,
    },
    pony: {
      name: 'Pony unicorno', speed: 9, jump: 8.5, fly: false,
      weapon: 'stella', fireRate: 0.2, power: 1, camDist: 5.5, camHeight: 2.6, eyeHeight: 1.6,
    },
    dinocorn: {
      name: 'DinoCorn alato', speed: 18, jump: 0, fly: true, maxAltitude: 90,
      weapon: 'arcobaleno', dps: 14, range: 140, camDist: 11, camHeight: 4, eyeHeight: 3,
    },
    convert: {
      name: 'Convertito', speed: 4, jump: 0, fly: false,
      weapon: 'bolla', fireRate: 1.4, power: 0.5, eyeHeight: 1.6,
    },
  },

  // Tipologie di ex guardie che si uniscono alla festa
  converts: ['drag', 'harness', 'hippie'],

  // Tipologie di guardie e da che livello compaiono (ipotesi da validare)
  guards: {
    agente:     { name: 'Agente',     speed: 3.2, radius: 0.6, rigidity: 3,  fromLevel: 1 },
    scudo:      { name: 'Scudo',      speed: 2.6, radius: 0.7, rigidity: 7,  fromLevel: 3 },
    camionetta: { name: 'Camionetta', speed: 2.0, radius: 2.2, rigidity: 24, fromLevel: 5 },
  },

  shot: { speed: 45, life: 2.5 },
  gravity: 22,

  soundSystem: { maxEnergy: 100, drainPerGuard: 2.5, refillOnWin: 40 },

  /*
    REGOLE DI CRESCITA – non conteggi fissi, ma formule.
    Livello 1: 2 piccoli dino + 2 pony contro `startGuards` guardie.
    Guardie al livello n = startGuards × guardGrowth^(n-1).
    La famiglia cresce da sola: ogni guardia convertita resta per sempre.
    Ogni livello arriva anche un nuovo membro della famiglia (vedi level.js).
  */
  levels: {
    startFamily: ['dino', 'dino', 'pony', 'pony'],
    startGuards: 4,
    guardGrowth: 1.35,
    waves: 5,            // ogni livello arriva in 5 ondate
    waveInterval: 5,     // secondi tra un'ondata e l'altra
    maxGuardsOnField: 350, // tetto tecnico per le prestazioni
  },

  music: { bpm: 142 },
};
