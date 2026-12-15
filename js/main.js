/*
  MAIN – il "direttore d'orchestra".
  Crea renderer, scena e telecamera, tiene le liste di tutti gli attori,
  gestisce livelli e interfaccia, e fa girare il GAME LOOP:

      ogni frame →  leggi input → aggiorna il mondo → disegna → ripeti

  Tutto il resto (modelli, attori, regole dei livelli) vive in file separati
  e viene importato qui. È la stessa idea dei componenti in Figma:
  pezzi piccoli con una responsabilità sola, composti insieme.
*/
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { Music } from './audio.js';
import { Level } from './level.js';
import { buildWorld, SoundSystem, heightAt } from './world.js';
import { Ally, Guard, Shot, Particle } from './actors.js';

/* ---------- Setup di Three.js ---------- */
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1200);
camera.rotation.order = 'YXZ'; // prima gira a destra/sinistra (Y), poi su/giù (X): come la testa

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

buildWorld(scene);
Input.init(canvas);

/* ---------- Riferimenti all'interfaccia (DOM) ---------- */
const $ = (id) => document.getElementById(id);
const ui = {
  hud: $('hud'), level: $('hud-level'), energy: $('hud-energy'), energyBar: $('hud-energy-bar'),
  family: $('hud-family'), guards: $('hud-guards'), player: $('hud-player'), camera: $('hud-camera'),
  screen: $('screen'), title: $('screen-title'), text: $('screen-text'), btn: $('screen-btn'),
  options: $('screen-options'), flight: $('opt-flight'), toast: $('toast'), crosshair: $('crosshair'),
};

/* ---------- Stato del gioco ---------- */
const game = {
  scene,
  sound: new SoundSystem(scene),
  allies: [], guards: [], shots: [], particles: [],
  player: null,
  cam: { yaw: 0, pitch: -0.15, mode: 'terza' },
  level: 1,
  levelTotal: 0, toSpawn: 0, waveTimer: 0,
  state: 'menu', // 'menu' | 'playing' | 'paused' | 'between' | 'lost'
  time: 0,
  pulse: 0,
  party: 0,

  /* --- servizi che gli attori usano --- */

  nearestGuard(pos, maxDist) {
    let best = null, bestD = maxDist;
    for (const g of this.guards) {
      if (g.dead) continue;
      const d = Math.hypot(g.pos.x - pos.x, g.pos.z - pos.z);
      if (d < bestD) { bestD = d; best = g; }
    }
    return best;
  },

  // Dove sta mirando il giocatore: seguo il raggio della telecamera finché tocca il suolo
  aimPoint() {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const p = camera.position.clone();
    const range = this.player.form.range || 120;
    let groundT = range;
    for (let t = 0; t < range; t += 1.5) {
      p.addScaledVector(dir, 1.5);
      if (p.y < heightAt(p.x, p.z)) { groundT = t; break; }
    }
    // Aim assist: se una guardia è vicina alla linea di mira, puntiamo lei
    let best = null, bestT = groundT;
    const toG = new THREE.Vector3();
    for (const g of this.guards) {
      if (g.dead) continue;
      const c = g.center();
      toG.copy(c).sub(camera.position);
      const t = toG.dot(dir);
      if (t < 0 || t > bestT) continue;
      if (toG.addScaledVector(dir, -t).length() < g.type.radius + 1.5) { best = c; bestT = t; }
    }
    return best || p;
  },

  spawnShot(ally, target) {
    const power = ally.form.power;
    this.shots.push(new Shot(this, ally.muzzle(), target, ally.form.weapon, power));
  },

  // Raggio arcobaleno: colpisce TUTTE le guardie vicine alla linea, finché tieni premuto
  fireBeam(ally, target, dt) {
    const start = ally.muzzle();
    const dir = target.clone().sub(start);
    const len = Math.min(dir.length(), ally.form.range);
    dir.normalize();
    const beam = ally.beam;
    beam.visible = true;
    beam.position.copy(start);
    beam.lookAt(start.clone().addScaledVector(dir, len));
    beam.scale.set(1 + this.pulse, 1 + this.pulse, len);
    beam.material.color.setHSL((this.time * 1.5) % 1, 1, 0.6);

    const toG = new THREE.Vector3();
    for (const g of this.guards) {
      if (g.dead) continue;
      toG.copy(g.center()).sub(start);
      const along = toG.dot(dir);
      if (along < 0 || along > len) continue;
      const off = toG.addScaledVector(dir, -along).length(); // distanza dalla linea
      if (off < g.type.radius + 0.8) {
        g.hit(ally.form.dps * dt, this);
        if (Math.random() < 0.2) this.burst(g.center(), 1, false);
      }
    }
  },

  convertGuard(g) {
    const type = g.kind === 'camionetta' ? 'partyvan' : CONFIG.converts[Math.floor(Math.random() * CONFIG.converts.length)];
    this.allies.push(new Ally(this, 'convert', g.pos.x, g.pos.z, type));
    this.burst(g.center(), 14, true);
    Music.convert();
    this.party += type === 'partyvan' ? 5 : 1; // i mezzi convertiti fanno crescere di più la festa
    this.sound.setParty(this.party);
  },

  burst(at, n, rainbow) {
    for (let i = 0; i < n && this.particles.length < 500; i++) {
      const c = rainbow ? CONFIG.colors.rainbow[i % CONFIG.colors.rainbow.length] : 0xffe14f;
      this.particles.push(new Particle(this, at, c));
    }
  },
};

/* ---------- Livelli ---------- */

function addFamily(kind, near) {
  const a = Math.random() * Math.PI * 2;
  const ally = new Ally(game, kind, near.x + Math.cos(a) * 4, near.z + Math.sin(a) * 4);
  game.allies.push(ally);
  return ally;
}

function newGame(withFlight) {
  [...game.allies, ...game.guards, ...game.shots, ...game.particles].forEach((x) => x.dispose(scene));
  Object.assign(game, { allies: [], guards: [], shots: [], particles: [], party: 0 });
  game.sound.setParty(0);
  const spawn = { x: 0, z: 22 };
  CONFIG.levels.startFamily.forEach((k) => addFamily(k, spawn));
  game.player = game.allies[0];
  if (withFlight) game.player = addFamily('dinocorn', spawn); // modalità prova
  game.cam.yaw = 0;
  startLevel(1);
}

function startLevel(n) {
  game.level = n;
  game.levelTotal = Level.guardCount(n);
  game.toSpawn = game.levelTotal;
  game.waveTimer = 2;
  game.sound.energy = Math.min(CONFIG.soundSystem.maxEnergy, game.sound.energy);
  if (n > 1) {
    const kind = Level.newFamilyKind(n);
    addFamily(kind, game.player.pos);
    toast(`Livello ${n} · è arrivato un ${CONFIG.forms[kind].name} nella famiglia!`);
  } else {
    toast('Livello 1 · difendete il sound system!');
  }
  game.state = 'playing';
}

function spawnWave() {
  const room = CONFIG.levels.maxGuardsOnField - game.guards.length;
  const batch = Math.min(game.toSpawn, Math.ceil(game.levelTotal / CONFIG.levels.waves), room);
  const p = Level.spawnPoint(); // ogni ondata arriva compatta da una direzione
  for (let i = 0; i < batch; i++) {
    const kind = Level.pickGuardKind(game.level);
    game.guards.push(new Guard(game, kind, p.x + (Math.random() - 0.5) * 16, p.z + (Math.random() - 0.5) * 16));
  }
  game.toSpawn -= batch;
}

function switchCreature(step) {
  const family = game.allies.filter((a) => a.isFamily);
  const i = family.indexOf(game.player);
  game.player = family[(i + step + family.length) % family.length];
  game.cam.yaw = game.player.heading;
}

/* ---------- Schermate e messaggi ---------- */

let toastTimer = 0;
function toast(msg) {
  ui.toast.textContent = msg;
  ui.toast.hidden = false;
  toastTimer = 3.5;
}

function showScreen(title, text, btn, showOptions = false) {
  ui.title.textContent = title;
  ui.text.textContent = text;
  ui.btn.textContent = btn;
  ui.options.hidden = !showOptions;
  ui.screen.hidden = false;
}

ui.btn.addEventListener('click', () => {
  Music.start();
  if (game.state === 'menu') newGame(ui.flight.checked);
  else if (game.state === 'lost') {
    game.guards.forEach((g) => g.dispose(scene));
    game.guards = [];
    game.sound.energy = CONFIG.soundSystem.maxEnergy;
    startLevel(game.level);
  }
  Input.lock(canvas);
});

// Clic sul gioco = riprendi il controllo del mouse
canvas.addEventListener('click', () => { if (game.state === 'playing' && !Input.locked) Input.lock(canvas); });

document.addEventListener('pointerlockchange', () => {
  if (Input.locked) {
    ui.screen.hidden = true;
    ui.hud.hidden = false;
    ui.crosshair.hidden = false;
    if (game.state === 'paused') game.state = 'playing';
  } else if (game.state === 'playing' || game.state === 'between') {
    game.state = game.state === 'between' ? 'between' : 'paused';
    showScreen('Pausa', 'La festa ti aspetta.', 'Riprendi');
  }
});

/* ---------- Telecamera ---------- */

function updateCamera() {
  const p = game.player, f = p.form, c = game.cam;
  camera.rotation.set(c.pitch, c.yaw, 0);
  const head = p.pos.clone();
  head.y += f.eyeHeight;
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);

  if (c.mode === 'prima') {
    camera.position.copy(head).addScaledVector(forward, 0.6);
    p.mesh.visible = false;
  } else {
    // terza persona "sopra la spalla" (come negli sparatutto action):
    // dietro, un po' sopra e un po' a destra, così la creatura non copre il mirino
    const right = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
    camera.position.copy(head).addScaledVector(forward, -f.camDist).addScaledVector(right, f.camDist * 0.3);
    camera.position.y += f.camHeight * 0.5;
    p.mesh.visible = true;
  }
  const minY = heightAt(camera.position.x, camera.position.z) + 0.5;
  if (camera.position.y < minY) camera.position.y = minY;
}

/* ---------- Game loop ---------- */

const clock = new THREE.Clock();

function update(dt) {
  // Sguardo col mouse
  game.cam.yaw -= Input.look.x * 0.0022;
  game.cam.pitch = Math.max(-1.3, Math.min(1.1, game.cam.pitch - Input.look.y * 0.0022));

  // Azioni singole
  if (Input.wasPressed('KeyV')) game.cam.mode = game.cam.mode === 'terza' ? 'prima' : 'terza';
  if (Input.wasPressed('KeyE')) switchCreature(1);
  if (Input.wasPressed('KeyQ')) switchCreature(-1);
  if (Input.wasPressed('KeyM')) Music.toggle();

  // Ondate di guardie
  game.waveTimer -= dt;
  if (game.toSpawn > 0 && game.waveTimer <= 0) {
    spawnWave();
    game.waveTimer = CONFIG.levels.waveInterval;
  }

  // Aggiorna tutti, poi togli chi ha finito ("dead")
  for (const list of ['allies', 'guards', 'shots', 'particles']) {
    for (const x of game[list]) x.update(dt, game);
    game[list] = game[list].filter((x) => {
      if (x.dead) x.dispose(scene);
      return !x.dead;
    });
  }

  // Vittoria / sconfitta
  if (game.state === 'playing' && game.toSpawn === 0 && game.guards.length === 0) {
    game.state = 'between';
    toast(`Livello ${game.level} superato! Le guardie tornano più numerose…`);
    game.sound.energy = Math.min(CONFIG.soundSystem.maxEnergy, game.sound.energy + CONFIG.soundSystem.refillOnWin);
    setTimeout(() => startLevel(game.level + 1), 4000);
  }
  if (game.sound.energy <= 0 && game.state === 'playing') {
    game.state = 'lost';
    game.sound.energy = 0;
    document.exitPointerLock();
    showScreen('La festa è stata smontata', 'Ma la famiglia non si arrende mai. Le guardie convertite restano con voi.', 'Riprova il livello');
  }
}

function updateHud() {
  const e = Math.max(0, game.sound.energy);
  ui.level.textContent = game.level;
  ui.energy.style.width = `${e}%`;
  ui.energyBar.setAttribute('aria-valuenow', Math.round(e));
  ui.family.textContent = game.allies.length;
  ui.guards.textContent = game.guards.length + game.toSpawn;
  ui.player.textContent = game.player.displayName;
  ui.camera.textContent = game.cam.mode === 'terza' ? '3ª persona' : '1ª persona';
}

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05); // se il tab si blocca, niente salti enormi
  game.time += dt;
  game.pulse = Music.pulse();
  Music.intensity = Math.min(1, game.party / 30);
  Music.update();
  game.sound.update(dt, game.time, game.pulse);

  if (game.state === 'playing' || game.state === 'between') update(dt);
  if (game.player) { updateCamera(); updateHud(); }
  else { // menu: la telecamera gira lenta intorno al sound system
    camera.position.set(Math.sin(game.time * 0.1) * 40, 12, Math.cos(game.time * 0.1) * 40);
    camera.lookAt(0, 4, 0);
  }

  if (toastTimer > 0 && (toastTimer -= dt) <= 0) ui.toast.hidden = true;
  Input.endFrame();
  renderer.render(scene, camera);
}
loop();

// Utile per fare esperimenti dalla console del browser (es. game.party = 50)
window.game = game;
