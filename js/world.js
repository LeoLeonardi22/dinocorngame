/*
  WORLD – l'ambiente: deserto notturno con dune, montagne di cristallo,
  isole fluttuanti, cielo stellato e il sound system al centro.
*/
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mat } from './models.js';

/*
  Altezza del terreno in ogni punto (x, z).
  È una funzione "pura": stessa x,z → stessa altezza. La usiamo sia per
  costruire la mesh del deserto, sia per appoggiare le creature al suolo.
  Al centro (zona festa) il terreno è piatto.
*/
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const flat = Math.min(1, Math.max(0, (d - CONFIG.world.partyRadius * 0.5) / CONFIG.world.partyRadius));
  const dunes = 2.2 * Math.sin(x * 0.03) * Math.cos(z * 0.025) + 1.0 * Math.sin(x * 0.07 + z * 0.05);
  return dunes * flat;
}

export function buildWorld(scene) {
  const { size } = CONFIG.world;
  scene.background = new THREE.Color(CONFIG.colors.sky);
  scene.fog = new THREE.Fog(CONFIG.colors.sky, CONFIG.world.fogNear, CONFIG.world.fogFar);

  // Luci: cielo viola + sabbia (emisfera), luna, e la luce colorata del sound system
  scene.add(new THREE.HemisphereLight(0x9b6bff, 0x40203a, 1.4));
  const moon = new THREE.DirectionalLight(0xbfd4ff, 1.2);
  moon.position.set(-80, 120, -60);
  scene.add(moon);

  // Deserto: un piano suddiviso in tanti quadratini, alzati con heightAt()
  const geo = new THREE.PlaneGeometry(size, size, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, mat(CONFIG.colors.sand)));

  // Montagne con punte di cristallo, ad anello intorno all'arena
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 + Math.random() * 0.1;
    const r = size * 0.35 + Math.random() * 60;
    const h = 30 + Math.random() * 60;
    const m = new THREE.Mesh(new THREE.ConeGeometry(15 + Math.random() * 20, h, 5), mat(CONFIG.colors.mountain));
    m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r);
    scene.add(m);
    if (i % 3 === 0) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(5), mat(CONFIG.colors.crystal, { emissive: CONFIG.colors.crystal, emissiveIntensity: 1 }));
      c.position.set(m.position.x, h - 2, m.position.z);
      c.scale.y = 2;
      scene.add(c);
    }
  }

  // Isole fluttuanti in lontananza (dalle immagini di riferimento di Leo)
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 80;
    const island = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.ConeGeometry(10, 18, 6), mat(0x4a2c6e));
    rock.rotation.x = Math.PI;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 1.5, 6), mat(0x5fe08a));
    top.position.y = 9.5;
    island.add(rock, top);
    island.position.set(Math.cos(a) * r, 50 + Math.random() * 40, Math.sin(a) * r);
    scene.add(island);
  }

  // Stelle: 2000 punti su una grande sfera
  const starPos = [];
  for (let i = 0; i < 2000; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(480);
    if (v.y > 0) starPos.push(v.x, v.y, v.z);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, fog: false })));

  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c9, fog: false }));
  moonBall.position.set(-200, 220, -300);
  scene.add(moonBall);
}

/*
  SOUND SYSTEM – pile di casse al centro. Cresce con la festa (`setParty`)
  e pulsa a tempo di musica (`update` riceve il "pulse" della cassa).
*/
export class SoundSystem {
  constructor(scene) {
    this.group = new THREE.Group();
    this.radius = 6;
    this.energy = CONFIG.soundSystem.maxEnergy;
    this.cones = [];
    const box = mat(0x1b1030);
    for (let i = -2; i <= 2; i++) {
      for (let j = 0; j < 2 + (2 - Math.abs(i)); j++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.6), box);
        cab.position.set(i * 1.9, 0.9 + j * 1.85, 0);
        for (const side of [-1, 1]) { // altoparlanti su entrambi i lati
          const cone = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), mat(0xff4fd8, { emissive: 0xff4fd8, emissiveIntensity: 1 }));
          cone.position.set(0, 0, side * 0.81);
          if (side < 0) cone.rotation.y = Math.PI;
          cab.add(cone);
          this.cones.push(cone);
        }
        this.group.add(cab);
      }
    }
    // Fasci di luce che ruotano (coni trasparenti con blending additivo)
    this.beams = [];
    for (let i = 0; i < 6; i++) {
      const geo = new THREE.ConeGeometry(4, 60, 12, 1, true);
      geo.translate(0, -30, 0);
      const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: CONFIG.colors.rainbow[i], transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      beam.position.y = 9;
      this.group.add(beam);
      this.beams.push(beam);
    }
    this.light = new THREE.PointLight(0xff4fd8, 300, 80);
    this.light.position.set(0, 8, -4);
    this.group.add(this.light);
    scene.add(this.group);
    this.position = this.group.position;
  }

  // party = quanti convertiti ballano qui. Il sound system si ingrandisce, con un tetto.
  setParty(party) {
    const s = 1 + Math.min(2, party * 0.02);
    this.group.scale.setScalar(s);
    this.radius = 6 * s;
  }

  update(dt, time, pulse) {
    const hue = (time * 0.1) % 1;
    this.light.color.setHSL(hue, 1, 0.6);
    this.light.intensity = 150 + pulse * 400;
    const dim = this.energy < 25 ? 0.3 : 1; // se lo stanno smontando, si spegne
    this.cones.forEach((c, i) => {
      c.scale.setScalar(1 + pulse * 0.25);
      c.material.emissiveIntensity = (0.5 + pulse) * dim;
    });
    this.beams.forEach((b, i) => {
      const a = time * 0.6 + (i / this.beams.length) * Math.PI * 2;
      b.rotation.set(Math.sin(a) * 0.7 + Math.PI, 0, Math.cos(a * 1.3) * 0.7);
      b.material.opacity = (0.06 + pulse * 0.12) * dim;
    });
  }
}
