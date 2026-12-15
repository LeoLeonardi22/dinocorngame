// La scena della prova di volo: lo stesso deserto e lo stesso sound system del livello 1 (ScenaLivello), più il
// DinoCorn alato, l'orda di guardie disegnata a istanze e il raggio arcobaleno. Legge le regole (nucleo/volo.ts).

import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ScenaLivello } from './livello';
import { COLORI } from './scena';
import { CONVERTITA, type Volo } from '../nucleo/volo';

const ORDA = ['guardia-orda', 'convertita-drag-orda', 'convertita-harness-orda', 'convertita-hippie-orda'] as const;

/** Un GLB in una sola geometria con i colori nei vertici, pronta per un InstancedMesh. */
async function geometriaUnica(url: string): Promise<THREE.BufferGeometry> {
  const g = await new GLTFLoader().loadAsync(url);
  g.scene.updateMatrixWorld(true);
  const pezzi: THREE.BufferGeometry[] = [];
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k);
    if (!geo.getAttribute('color')) {
      const c = new Float32Array(geo.getAttribute('position').count * 3).fill(0.8);
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    pezzi.push(geo.index ? geo.toNonIndexed() : geo);
  });
  return mergeGeometries(pezzi)!;
}

export class ScenaVolo {
  readonly base: ScenaLivello;
  private orde: THREE.InstancedMesh[] = [];
  private alato = new THREE.Group();
  private corpo = new THREE.Group(); // dentro l'alato: si inclina in virata e in picchiata
  private mixer: THREE.AnimationMixer | null = null;
  private raggio: THREE.Mesh;
  private impatto: THREE.Mesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private su = new THREE.Vector3(0, 1, 0);
  private dirCamera = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.base = new ScenaLivello(canvas);
    const sc = this.base.scene;
    sc.fog = new THREE.Fog(COLORI.cielo, 60, 230);
    this.base.camera.far = 600;
    this.base.camera.updateProjectionMatrix();
    this.alato.add(this.corpo);
    sc.add(this.alato);

    // il raggio arcobaleno: un tubo a strisce dai colori dell'arcobaleno, che va dagli occhi a terra
    const tela = document.createElement('canvas');
    tela.width = 96;
    tela.height = 8;
    const c = tela.getContext('2d')!;
    // le strisce girano attorno al tubo: da qualunque lato lo guardi vedi l'arcobaleno
    const colori = ['#ff5fa8', '#ffb347', '#ffe66d', '#7be0a0', '#5fd3ff', '#a98bff'];
    colori.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect((i * 96) / colori.length, 0, 96 / colori.length + 1, 8);
    });
    const tex = new THREE.CanvasTexture(tela);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.CylinderGeometry(0.9, 0.3, 1, 16, 1, true) // stretto agli occhi, largo a terra;
    geo.translate(0, 0.5, 0);
    geo.rotateX(Math.PI / 2); // lungo z, da 0 a 1
    this.raggio = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.raggio.frustumCulled = false;
    sc.add(this.raggio);
    // il cerchio dove l'arcobaleno tocca terra: lì le guardie si convertono
    this.impatto = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 48),
      new THREE.MeshBasicMaterial({ color: COLORI.oro, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.impatto.rotation.x = -Math.PI / 2;
    sc.add(this.impatto);
  }

  async carica(totale: number): Promise<void> {
    const base = import.meta.env.BASE_URL;
    const [, geos, eroe] = await Promise.all([
      this.base.carica(),
      Promise.all(ORDA.map((n) => geometriaUnica(`${base}modelli/${n}.glb`))),
      new GLTFLoader().loadAsync(`${base}modelli/dinocorn-alato.glb`),
    ]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.orde = geos.map((g) => {
      const m = new THREE.InstancedMesh(g, mat, totale);
      m.count = 0;
      m.frustumCulled = false;
      this.base.scene.add(m);
      return m;
    });
    const modello = eroe.scene;
    modello.scale.setScalar(0.75);
    modello.traverse((o) => (o.frustumCulled = false));
    this.corpo.add(modello);
    this.mixer = new THREE.AnimationMixer(modello);
    const volo = eroe.animations.find((a) => a.name === 'volo');
    if (volo) this.mixer.clipAction(volo).play();
  }

  ridimensiona(): void {
    this.base.ridimensiona();
  }

  disegna(v: Volo, dt: number): void {
    const a = v.alato;
    // l'alato: posizione, direzione, inclinazione in virata (rollio) e in picchiata (beccheggio)
    this.alato.position.set(a.x, a.y, a.z);
    this.alato.rotation.y = a.dir;
    this.corpo.rotation.set(-a.salita * 0.35, 0, -a.virata * 0.6, 'YXZ');
    this.mixer?.update(dt * (a.spara ? 1.4 : 1));

    // l'orda: ogni guardia nella sua istanza (guardia o una delle tre trasformazioni)
    const o = v.orda;
    const conti = [0, 0, 0, 0];
    for (let i = 0; i < o.n; i++) {
      const quale = o.stato[i] === CONVERTITA ? 1 + o.variante[i] : 0;
      const salto = o.stato[i] === CONVERTITA ? Math.abs(Math.sin(o.passo[i])) * 0.3 : Math.abs(Math.sin(o.passo[i])) * 0.06;
      this.p.set(o.x[i], salto, o.z[i]);
      this.q.setFromAxisAngle(this.su, o.dir[i]);
      // la guardia colpita si gonfia un poco: si vede che la magia sta lavorando
      const g = 1 + (o.stato[i] === CONVERTITA ? 0 : o.conv[i] * 0.25);
      this.s.set(g, g, g);
      this.m.compose(this.p, this.q, this.s);
      this.orde[quale]?.setMatrixAt(conti[quale]++, this.m);
    }
    this.orde.forEach((m, k) => {
      m.count = conti[k];
      m.instanceMatrix.needsUpdate = true;
    });

    // l'arcobaleno: dagli occhi al punto d'impatto
    this.raggio.visible = this.impatto.visible = a.spara;
    if (a.spara) {
      // dagli occhi: la testa sta avanti e in alto rispetto al centro dell'alato
      const ox = a.x + Math.sin(a.dir) * 3.2;
      const oz = a.z + Math.cos(a.dir) * 3.2;
      const oy = a.y + 3.0;
      this.raggio.position.set(ox, oy, oz);
      const d = Math.hypot(a.bx - ox, a.bz - oz, oy);
      this.raggio.lookAt(a.bx, 0, a.bz);
      this.raggio.scale.set(1 + a.raggio * 0.08, 1 + a.raggio * 0.08, d);
      ((this.raggio.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.x -= dt * 1.5; // gira
      this.impatto.position.set(a.bx, 0.15, a.bz);
      this.impatto.scale.setScalar(a.raggio);
      if (Math.random() < 0.6) this.base.scoppi.lancia(a.bx + (Math.random() - 0.5) * a.raggio, 0.4, a.bz + (Math.random() - 0.5) * a.raggio, 3, 4);
    }
    for (const e of v.eventi) this.base.scoppi.lancia(e.x, 1.2, e.z, 12, 4);

    this.base.ambiente(v.t, v.energia, v.festa, dt);

    // telecamera alle spalle e sopra, che segue la direzione con un filo di ritardo
    const dd = Math.atan2(Math.sin(a.dir - this.dirCamera), Math.cos(a.dir - this.dirCamera));
    this.dirCamera += dd * Math.min(1, dt * 3.5);
    const cam = this.base.camera;
    const verticale = cam.aspect < 1;
    // alta sopra l'alato e un po' dietro, che guarda giù in avanti: l'alato sta in basso nello schermo e l'arcobaleno
    // va "in su", verso le guardie davanti. (Più bassa, il punto a terra davanti sembrava dietro di lui.)
    const dietro = verticale ? 16 : 13;
    const alto = verticale ? 24 : 19;
    cam.position.set(a.x - Math.sin(this.dirCamera) * dietro, a.y + alto, a.z - Math.cos(this.dirCamera) * dietro);
    const avanti = a.y * 1.25 + 7;
    cam.lookAt(a.x + Math.sin(this.dirCamera) * avanti, 0, a.z + Math.cos(this.dirCamera) * avanti);
    this.base.renderer.render(this.base.scene, cam);
  }
}
