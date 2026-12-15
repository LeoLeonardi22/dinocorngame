/*
  ACTORS – le "cose vive" del mondo: alleati, guardie, proiettili, particelle.
  Ogni classe ha un metodo update(dt, game) chiamato a ogni frame.
  `dt` è il tempo passato dall'ultimo frame, in secondi: moltiplicando
  le velocità per dt il gioco va uguale a 60 o a 144 fotogrammi al secondo.

  La classe NON disegna niente: possiede una mesh di Three.js (this.mesh)
  e si limita a spostarla. Il disegno vero lo fa il renderer in main.js.
*/
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { heightAt } from './world.js';
import { makeDino, makePony, makeDinocorn, makeConvert, makeGuard, makeShot, makeBeam, mat } from './models.js';

const rand = (a, b) => a + Math.random() * (b - a);
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FAMILY = ['dino', 'pony', 'dinocorn'];
const BUILDERS = { dino: makeDino, pony: makePony, dinocorn: makeDinocorn };

/*
  ALLY – membri della famiglia (dino, pony, dinocorn) e guardie convertite.
  Uno solo per volta è guidato dal giocatore (game.player), gli altri
  li muove una piccola intelligenza artificiale (updateAI).
*/
export class Ally {
  constructor(game, kind, x, z, convertType = null) {
    this.kind = kind;
    this.isFamily = FAMILY.includes(kind);
    this.form = CONFIG.forms[this.isFamily ? kind : 'convert'];
    this.convertType = convertType;
    this.mesh = this.isFamily ? BUILDERS[kind]() : makeConvert(convertType);
    this.pos = this.mesh.position;
    this.pos.set(x, heightAt(x, z), z);
    this.heading = Math.random() * Math.PI * 2;
    this.vy = 0;
    this.grounded = true;
    this.stun = 0;
    this.cooldown = Math.random();
    this.walk = 0;
    this.seed = Math.random() * 100;
    this.wander = new THREE.Vector2(rand(-1, 1), rand(-1, 1));
    this.canShoot = convertType !== 'partyvan';
    game.scene.add(this.mesh);
    if (this.form.weapon === 'arcobaleno') {
      this.beam = makeBeam();
      game.scene.add(this.beam);
    }
    if (this.form.fly) this.pos.y += 10; // i DinoCorn alati arrivano già in volo
  }

  get displayName() { return this.form.name; }

  // Punto del mondo da cui escono gli spari (gli occhi / la bocca)
  muzzle() {
    this.mesh.updateMatrixWorld();
    return this.mesh.localToWorld(this.mesh.userData.muzzle.clone());
  }

  update(dt, game) {
    if (this.beam) this.beam.visible = false; // si riaccende solo se sta sparando
    const ground = heightAt(this.pos.x, this.pos.z);
    let moving = false;

    if (this.stun > 0) {
      this.stun -= dt;
      this.mesh.rotation.z = Math.sin(game.time * 25) * 0.25; // barcolla, ma nessuno si fa male
    } else {
      this.mesh.rotation.z = 0;
      this.cooldown -= dt;
      moving = this === game.player ? this.updateControlled(dt, game) : this.updateAI(dt, game);
    }

    // Fisica verticale: gravità per chi cammina, quota libera per chi vola
    if (!this.form.fly) {
      this.vy -= CONFIG.gravity * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= ground) { this.pos.y = ground; this.vy = 0; this.grounded = true; }
    } else {
      this.pos.y = Math.min(ground + this.form.maxAltitude, Math.max(ground, this.pos.y));
    }

    // Tieni tutti dentro l'arena
    const r = Math.hypot(this.pos.x, this.pos.z), max = CONFIG.world.size * 0.32;
    if (r > max) { this.pos.x *= max / r; this.pos.z *= max / r; }

    this.animate(dt, game, moving, ground);
  }

  // --- Controllo del giocatore: movimento relativo alla telecamera ---
  updateControlled(dt, game) {
    const yaw = game.cam.yaw;
    const a = Input.axis();
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // avanti
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);  // destra
    this.pos.x += (fx * a.z + rx * a.x) * this.form.speed * dt;
    this.pos.z += (fz * a.z + rz * a.x) * this.form.speed * dt;
    this.heading = yaw; // la creatura guarda dove guardi tu

    if (this.form.fly) {
      const climb = this.form.speed * 0.6 * dt;
      if (Input.held('Space')) this.pos.y += climb;
      if (Input.held('ShiftLeft') || Input.held('ShiftRight') || Input.held('KeyC')) this.pos.y -= climb;
    } else if (this.grounded && Input.wasPressed('Space')) {
      this.vy = this.form.jump;
      this.grounded = false;
    }

    if (Input.mouseDown) this.fire(game, game.aimPoint(), dt);
    return a.x !== 0 || a.z !== 0;
  }

  // --- Intelligenza artificiale: cerca guardie, resta vicino al gruppo ---
  updateAI(dt, game) {
    const anchor = this.isFamily ? game.player.pos : game.sound.position;
    const sight = this.form.fly ? 110 : this.isFamily ? 60 : 30;
    const target = game.nearestGuard(this.pos, sight);
    let dx = 0, dz = 0;

    if (target) {
      const d = dist2D(this.pos, target.pos) || 1;
      const keep = this.form.fly ? 25 : 12; // distanza "di tiro" preferita
      const dir = d > keep ? 1 : -0.5;
      dx += ((target.pos.x - this.pos.x) / d) * dir;
      dz += ((target.pos.z - this.pos.z) / d) * dir;
      this.heading = Math.atan2(-(target.pos.x - this.pos.x), -(target.pos.z - this.pos.z));
      if (this.canShoot) this.fire(game, target.center(), dt);
    } else {
      if (Math.random() < dt * 0.8) this.wander.set(rand(-1, 1), rand(-1, 1));
      dx += this.wander.x * 0.4;
      dz += this.wander.y * 0.4;
    }

    const da = dist2D(this.pos, anchor);
    const leash = this.isFamily ? 18 : 16;
    if (da > leash) { dx += (anchor.x - this.pos.x) / da * 1.5; dz += (anchor.z - this.pos.z) / da * 1.5; }

    const len = Math.hypot(dx, dz);
    if (len < 0.05) return false;
    const speed = this.form.speed * (this.isFamily ? 0.8 : 1);
    this.pos.x += (dx / len) * speed * dt;
    this.pos.z += (dz / len) * speed * dt;
    if (!target) this.heading = Math.atan2(-dx, -dz);

    if (this.form.fly) { // quota di crociera
      const want = heightAt(this.pos.x, this.pos.z) + 14;
      this.pos.y += (want - this.pos.y) * Math.min(1, dt * 1.5);
    } else if (this.isFamily && this.grounded && Math.random() < dt * 0.5) {
      this.vy = this.form.jump * 0.7; this.grounded = false; // i piccoli saltellano
    }
    return true;
  }

  fire(game, target, dt) {
    if (this.form.weapon === 'arcobaleno') game.fireBeam(this, target, dt);
    else if (this.cooldown <= 0) {
      this.cooldown = this.form.fireRate;
      game.spawnShot(this, target);
    }
  }

  animate(dt, game, moving, ground) {
    const ud = this.mesh.userData;
    this.mesh.rotation.y = this.heading;
    if (moving) this.walk += dt * this.form.speed * 1.2;
    ud.legs.forEach((leg, i) => { leg.rotation.x = moving ? Math.sin(this.walk + (i % 2) * Math.PI) * 0.7 : 0; });
    if (ud.wings) {
      const flap = Math.sin(game.time * 7) * 0.55;
      ud.wings[0].rotation.z = flap;
      ud.wings[1].rotation.z = -flap;
    }
    // i convertiti ballano a tempo di musica
    if (!this.isFamily && !moving) {
      this.pos.y = ground + game.pulse * 0.35;
      this.mesh.rotation.y += Math.sin(game.time * 2 + this.seed) * 0.6;
    }
  }

  dispose(scene) {
    scene.remove(this.mesh);
    if (this.beam) scene.remove(this.beam);
  }
}

/*
  GUARD – cammina verso il sound system per smontarlo.
  Non ha "vita" ma "rigidità": i laser la ammorbidiscono (si colora di rosa)
  finché si converte e passa dalla parte della festa.
*/
const GUARD_COLOR = new THREE.Color(CONFIG.colors.guard);
const SOFT_COLOR = new THREE.Color(CONFIG.colors.guardSoft);

export class Guard {
  constructor(game, kind, x, z) {
    this.kind = kind;
    this.type = CONFIG.guards[kind];
    this.rigidity = this.type.rigidity;
    this.dead = false;
    this.mesh = makeGuard(kind);
    this.pos = this.mesh.position;
    this.pos.set(x, heightAt(x, z), z);
    this.walk = Math.random() * 6;
    game.scene.add(this.mesh);
  }

  center() {
    return new THREE.Vector3(this.pos.x, this.pos.y + (this.kind === 'camionetta' ? 1.3 : 1.1), this.pos.z);
  }

  update(dt, game) {
    const s = game.sound;
    const d = dist2D(this.pos, s.position) || 1;
    const ud = this.mesh.userData;
    this.mesh.rotation.y = Math.atan2(-(s.position.x - this.pos.x), -(s.position.z - this.pos.z));

    if (d > s.radius + this.type.radius + 1) {
      this.pos.x += ((s.position.x - this.pos.x) / d) * this.type.speed * dt;
      this.pos.z += ((s.position.z - this.pos.z) / d) * this.type.speed * dt;
      this.walk += dt * 8;
      ud.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(this.walk + i * Math.PI) * 0.6));
    } else {
      // arrivata: smonta il sound system
      s.energy -= CONFIG.soundSystem.drainPerGuard * (this.kind === 'camionetta' ? 3 : 1) * dt;
      if (ud.baton) ud.baton.rotation.x = -0.8 + Math.sin(game.time * 10) * 0.8;
    }
    this.pos.y = heightAt(this.pos.x, this.pos.z);
    if (ud.sirens) ud.sirens.forEach((m, i) => (m.visible = Math.sin(game.time * 12) > 0 === !!i));

    // se tocca una creatura a terra la stordisce per un attimo e la spinge via
    for (const a of game.allies) {
      if (a.stun > 0 || a.pos.y - heightAt(a.pos.x, a.pos.z) > 1.2) continue;
      const dd = dist2D(this.pos, a.pos);
      if (dd < this.type.radius + 0.7) {
        a.stun = 1.0;
        a.pos.x += ((a.pos.x - this.pos.x) / (dd || 1)) * 2;
        a.pos.z += ((a.pos.z - this.pos.z) / (dd || 1)) * 2;
      }
    }
  }

  hit(power, game) {
    if (this.dead) return;
    this.rigidity -= power;
    const soft = 1 - Math.max(0, this.rigidity) / this.type.rigidity;
    this.mesh.userData.bodyMat.color.lerpColors(GUARD_COLOR, SOFT_COLOR, soft);
    if (this.rigidity <= 0) {
      this.dead = true;
      game.convertGuard(this);
    }
  }

  dispose(scene) { scene.remove(this.mesh); }
}

// SHOT – bolla laser o stellina: vola dritta finché tocca una guardia o il suolo
export class Shot {
  constructor(game, from, to, weapon, power) {
    this.mesh = makeShot(weapon);
    this.pos = this.mesh.position;
    this.pos.copy(from);
    this.vel = to.clone().sub(from).normalize().multiplyScalar(CONFIG.shot.speed);
    this.life = CONFIG.shot.life;
    this.power = power;
    this.spin = weapon === 'stella';
    this.dead = false;
    this.mesh.lookAt(to);
    game.scene.add(this.mesh);
  }

  update(dt, game) {
    this.pos.addScaledVector(this.vel, dt);
    if (this.spin) this.mesh.rotation.z += dt * 15;
    this.life -= dt;
    if (this.life <= 0 || this.pos.y < heightAt(this.pos.x, this.pos.z)) { this.dead = true; return; }
    for (const g of game.guards) {
      if (g.dead) continue;
      if (this.pos.distanceTo(g.center()) < g.type.radius + 0.5) {
        g.hit(this.power, game);
        game.burst(this.pos, 4, false);
        this.dead = true;
        return;
      }
    }
  }

  dispose(scene) { scene.remove(this.mesh); }
}

// PARTICLE – brillantini decorativi (conversioni, colpi)
const PARTICLE_GEO = new THREE.OctahedronGeometry(0.15);
export class Particle {
  constructor(game, at, color) {
    this.mesh = new THREE.Mesh(PARTICLE_GEO, mat(color, { emissive: color, emissiveIntensity: 2 }));
    this.pos = this.mesh.position;
    this.pos.copy(at);
    this.vel = new THREE.Vector3().randomDirection().multiplyScalar(rand(3, 9));
    this.vel.y = Math.abs(this.vel.y) + 3;
    this.life = rand(0.5, 1.1);
    this.dead = false;
    game.scene.add(this.mesh);
  }
  update(dt) {
    this.vel.y -= 9 * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.mesh.rotation.x += dt * 8;
    this.life -= dt;
    this.mesh.scale.setScalar(Math.max(0.01, this.life));
    if (this.life <= 0) this.dead = true;
  }
  dispose(scene) { scene.remove(this.mesh); }
}
