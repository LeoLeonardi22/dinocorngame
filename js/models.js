/*
  MODELS – costruisce i modelli 3D "low poly" con forme base di Three.js
  (sfere, coni, cilindri, box). Niente file esterni.

  Convenzioni (importanti per non impazzire):
  - ogni modello è un THREE.Group con i piedi a y = 0
  - la "faccia" guarda verso -Z (la direzione "avanti" di Three.js)
  - in group.userData mettiamo i pezzi da animare (zampe, ali…) e
    il punto da cui escono gli spari (`muzzle`)

  Domani questi modelli si possono sostituire con file .glb fatti in
  Blender o Spline: basta che rispettino le stesse convenzioni.
*/
import * as THREE from 'three';
import { CONFIG } from './config.js';

// Cache dei materiali: stesso colore = stesso materiale = meno lavoro per la GPU
const cache = new Map();
export function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, ...extra }));
  return cache.get(key);
}
const glow = (color, intensity = 1.5) => mat(color, { emissive: color, emissiveIntensity: intensity });

// Piccolo helper: crea una mesh, la posiziona e la aggiunge al gruppo
function add(group, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  group.add(m);
  return m;
}

function eyes(g, y, z, spread, size, color = 0xffffff) {
  for (const s of [-1, 1]) {
    add(g, new THREE.SphereGeometry(size, 8, 6), mat(color), s * spread, y, z);
    add(g, new THREE.SphereGeometry(size * 0.55, 6, 4), mat(0x120a24), s * spread, y, z - size * 0.6);
  }
}

function legs(g, positions, height, radius, color) {
  return positions.map(([x, z]) => {
    const pivot = new THREE.Group(); // il pivot sta in alto: la zampa ruota come un'anca
    pivot.position.set(x, height, z);
    add(pivot, new THREE.CylinderGeometry(radius, radius * 0.8, height, 6), mat(color), 0, -height / 2, 0);
    g.add(pivot);
    return pivot;
  });
}

/* ---------------- FAMIGLIA ---------------- */

export function makeDino() {
  const g = new THREE.Group();
  const green = 0x5fe08a, dark = 0x2fae5c;
  add(g, new THREE.SphereGeometry(0.55, 10, 8), mat(green), 0, 0.75, 0).scale.set(1, 0.85, 1.3);
  add(g, new THREE.SphereGeometry(0.38, 10, 8), mat(green), 0, 1.05, -0.75);
  const tail = add(g, new THREE.ConeGeometry(0.28, 1.2, 6), mat(green), 0, 0.65, 0.95);
  tail.rotation.x = Math.PI / 2 + 0.2;
  for (let i = 0; i < 4; i++) { // piastre sulla schiena
    add(g, new THREE.ConeGeometry(0.12, 0.35, 4), mat(dark), 0, 1.25 - i * 0.05, -0.3 + i * 0.3);
  }
  eyes(g, 1.15, -1.05, 0.16, 0.1);
  g.userData.legs = legs(g, [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.35], [0.3, 0.35]], 0.45, 0.11, dark);
  g.userData.muzzle = new THREE.Vector3(0, 1.05, -1.1);
  return g;
}

export function makePony() {
  const g = new THREE.Group();
  const body = 0xf4e9ff;
  add(g, new THREE.SphereGeometry(0.5, 10, 8), mat(body), 0, 1.0, 0).scale.set(0.9, 0.85, 1.35);
  const neck = add(g, new THREE.CylinderGeometry(0.18, 0.25, 0.6, 6), mat(body), 0, 1.35, -0.5);
  neck.rotation.x = -0.6;
  add(g, new THREE.SphereGeometry(0.3, 10, 8), mat(body), 0, 1.65, -0.75).scale.set(0.9, 0.9, 1.2);
  const horn = add(g, new THREE.ConeGeometry(0.06, 0.4, 6), glow(0xffd23f, 0.6), 0, 1.95, -0.85);
  horn.rotation.x = -0.5;
  CONFIG.colors.rainbow.forEach((c, i) => { // criniera e coda arcobaleno
    add(g, new THREE.SphereGeometry(0.1, 6, 4), mat(c), 0, 1.85 - i * 0.1, -0.55 + i * 0.08);
    add(g, new THREE.SphereGeometry(0.11, 6, 4), mat(c), 0, 1.05 - i * 0.08, 0.7 + i * 0.05);
  });
  eyes(g, 1.72, -1.0, 0.13, 0.09);
  g.userData.legs = legs(g, [[-0.22, -0.35], [0.22, -0.35], [-0.22, 0.35], [0.22, 0.35]], 0.7, 0.07, 0xd9c8f0);
  g.userData.muzzle = new THREE.Vector3(0, 1.72, -1.05);
  return g;
}

// Ala: un triangolo piatto. Il pivot sta sulla spalla così l'ala sbatte.
function wing(side) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(side * 4.2, 0.8);
  shape.lineTo(side * 3.2, -0.4);
  shape.lineTo(side * 1.4, -1.6);
  shape.lineTo(0, -1.2);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2); // la sdraiamo in orizzontale
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0xff4fd8, emissive: 0x9b6bff, emissiveIntensity: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.9,
  }));
  const pivot = new THREE.Group();
  pivot.add(m);
  return pivot;
}

export function makeDinocorn() {
  const g = new THREE.Group();
  const body = 0xc58bff;
  add(g, new THREE.SphereGeometry(1.1, 12, 10), mat(body), 0, 1.8, 0).scale.set(1, 0.85, 1.5);
  const neck = add(g, new THREE.CylinderGeometry(0.4, 0.6, 1.4, 8), mat(body), 0, 2.6, -1.4);
  neck.rotation.x = -0.7;
  add(g, new THREE.SphereGeometry(0.65, 12, 10), mat(body), 0, 3.1, -2.1).scale.set(0.9, 0.85, 1.25);
  const horn = add(g, new THREE.ConeGeometry(0.14, 1.1, 8), glow(0xffd23f, 0.8), 0, 3.75, -2.35);
  horn.rotation.x = -0.6;
  for (let i = 0; i < 5; i++) { // piastre di cristallo sulla schiena
    add(g, new THREE.OctahedronGeometry(0.35 - i * 0.03), glow(CONFIG.colors.crystal, 0.9), 0, 2.75 - i * 0.08, -0.7 + i * 0.5)
      .scale.set(0.5, 1.4, 1);
  }
  const tail = add(g, new THREE.ConeGeometry(0.5, 2.6, 8), mat(body), 0, 1.6, 2.4);
  tail.rotation.x = Math.PI / 2 + 0.3;
  eyes(g, 3.2, -2.75, 0.3, 0.17, 0xfff6a8);
  g.userData.legs = legs(g, [[-0.55, -0.7], [0.55, -0.7], [-0.55, 0.8], [0.55, 0.8]], 1.0, 0.2, 0x9b6bff);
  const wl = wing(-1), wr = wing(1);
  wl.position.set(-0.6, 2.5, -0.2);
  wr.position.set(0.6, 2.5, -0.2);
  g.add(wl, wr);
  g.userData.wings = [wl, wr];
  g.userData.muzzle = new THREE.Vector3(0, 3.2, -2.9);
  return g;
}

/* ---------------- GUARDIE ---------------- */

export function makeGuard(kind) {
  const g = new THREE.Group();
  // ogni guardia ha il SUO materiale del corpo, perché cambia colore mentre si converte
  const bodyMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.guard, flatShading: true, roughness: 0.6 });
  g.userData.bodyMat = bodyMat;

  if (kind === 'camionetta') {
    add(g, new THREE.BoxGeometry(2.2, 1.6, 4.2), bodyMat, 0, 1.3, 0);
    add(g, new THREE.BoxGeometry(2.0, 0.7, 0.1), mat(0x9fb3ff, { transparent: true, opacity: 0.7 }), 0, 1.6, -2.12);
    g.userData.sirens = [
      add(g, new THREE.BoxGeometry(0.5, 0.25, 0.3), glow(0x3f7bff, 2), -0.4, 2.2, -0.8),
      add(g, new THREE.BoxGeometry(0.5, 0.25, 0.3), glow(0xff3f5a, 2), 0.4, 2.2, -0.8),
    ];
    for (const [x, z] of [[-1.1, -1.4], [1.1, -1.4], [-1.1, 1.4], [1.1, 1.4]]) {
      add(g, new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10), mat(0x111111), x, 0.45, z).rotation.z = Math.PI / 2;
    }
    g.userData.legs = [];
    return g;
  }

  add(g, new THREE.CapsuleGeometry(0.32, 0.7, 4, 8), bodyMat, 0, 1.15, 0);
  add(g, new THREE.SphereGeometry(0.24, 8, 6), mat(0xe0b48a), 0, 1.85, 0);
  add(g, new THREE.SphereGeometry(0.29, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x11182f), 0, 1.88, 0); // casco
  add(g, new THREE.BoxGeometry(0.4, 0.18, 0.05), mat(0x9fb3ff, { transparent: true, opacity: 0.6 }), 0, 1.86, -0.26);
  const baton = add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.7, 5), mat(0x333333), 0.42, 1.1, -0.15);
  baton.rotation.x = -0.8;
  g.userData.baton = baton;
  if (kind === 'scudo') {
    add(g, new THREE.BoxGeometry(0.9, 1.3, 0.06), mat(0xb4c8ff, { transparent: true, opacity: 0.45 }), 0, 1.15, -0.55);
  }
  g.userData.legs = legs(g, [[-0.15, 0], [0.15, 0]], 0.55, 0.1, 0x11182f);
  return g;
}

/* ---------------- CONVERTITI ---------------- */

export function makeConvert(type) {
  const g = new THREE.Group();
  if (type === 'partyvan') { // la camionetta convertita diventa un furgone della festa
    CONFIG.colors.rainbow.forEach((c, i) => add(g, new THREE.BoxGeometry(2.2, 1.6, 0.7), mat(c), 0, 1.3, -1.75 + i * 0.7));
    add(g, new THREE.SphereGeometry(0.5, 8, 6), glow(0xff4fd8, 2), 0, 2.4, 0); // palla da discoteca
    for (const [x, z] of [[-1.1, -1.4], [1.1, -1.4], [-1.1, 1.4], [1.1, 1.4]]) {
      add(g, new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10), mat(0x111111), x, 0.45, z).rotation.z = Math.PI / 2;
    }
    g.userData.legs = [];
    return g;
  }

  const skin = { drag: 0xff4fd8, harness: 0xff8a3d, hippie: 0xb6ff3b }[type];
  add(g, new THREE.CapsuleGeometry(0.32, 0.7, 4, 8), mat(skin), 0, 1.15, 0);
  add(g, new THREE.SphereGeometry(0.24, 8, 6), mat(0xf2c7a0), 0, 1.85, 0);

  if (type === 'drag') { // parrucca enorme e abito a campana scintillante
    add(g, new THREE.SphereGeometry(0.42, 8, 6), mat(0xffe14f), 0, 2.05, 0.1);
    add(g, new THREE.ConeGeometry(0.6, 1.0, 8), glow(0xff4fd8, 0.5), 0, 0.75, 0);
  } else if (type === 'harness') { // cinghie incrociate sul petto
    for (const r of [0.6, -0.6]) {
      add(g, new THREE.BoxGeometry(0.08, 0.9, 0.7), mat(0x111111), 0, 1.25, 0).rotation.z = r;
    }
    add(g, new THREE.TorusGeometry(0.1, 0.03, 6, 10), mat(0xcccccc, { metalness: 1 }), 0, 1.25, -0.33);
  } else { // hippie: corona di fiori
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(g, new THREE.SphereGeometry(0.07, 6, 4), mat(i % 2 ? 0xffe14f : 0xff4fd8), Math.cos(a) * 0.25, 2.02, Math.sin(a) * 0.25);
    }
  }
  eyes(g, 1.9, -0.2, 0.08, 0.05);
  g.userData.legs = legs(g, [[-0.15, 0], [0.15, 0]], 0.55, 0.1, skin);
  g.userData.muzzle = new THREE.Vector3(0, 1.9, -0.3);
  return g;
}

/* ---------------- PROIETTILI ---------------- */

const starShape = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.12 : 0.3, a = (i / 10) * Math.PI * 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
})();
const geoStar = new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: false });
const geoBubble = new THREE.SphereGeometry(0.18, 8, 6);

export function makeShot(weapon) {
  if (weapon === 'stella') return new THREE.Mesh(geoStar, glow(0xffe14f, 2));
  return new THREE.Mesh(geoBubble, glow(0xff4fd8, 2));
}

// Raggio arcobaleno: un cilindro lungo 1, poi lo stiriamo e orientiamo a ogni frame
export function makeBeam() {
  const geo = new THREE.CylinderGeometry(0.22, 0.22, 1, 8, 1, true);
  geo.translate(0, 0.5, 0);
  geo.rotateX(Math.PI / 2); // ora va da z=0 a z=1
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: 0xff4fd8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  m.visible = false;
  return m;
}
