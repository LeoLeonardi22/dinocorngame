// La scena 3D del livello 1: deserto al tramonto, montagne di cristallo, sound system, famiglia, guardie, magie.
// Legge lo stato delle regole (nucleo/livello.ts) e lo disegna; non decide niente del gioco.

import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { COLORI } from './scena';
import { REGOLE, type Livello, type Tipo, giocatore } from '../nucleo/livello';

const MODELLI = ['dino-piccolo', 'pony-unicorno', 'guardia', 'convertita-drag', 'convertita-harness', 'convertita-hippie'] as const;
type NomeModello = (typeof MODELLI)[number];
const MODELLO_DI: Record<Tipo, NomeModello> = { dino: 'dino-piccolo', unicorno: 'pony-unicorno' };
const CONVERTITE: NomeModello[] = ['convertita-drag', 'convertita-harness', 'convertita-hippie'];
const ARCOBALENO = [COLORI.rosa, COLORI.oro, COLORI.acqua, COLORI.lavanda, COLORI.magenta, COLORI.perla];

interface FiguraGuardia {
  radice: THREE.Group;
  guardia: THREE.Object3D;
  convertite: THREE.Object3D[];
  barra: THREE.Group;
  riempi: THREE.Mesh;
}

/** Scintille di un'esplosione: posizione, velocità e vita, in una sola istanza. */
class Scoppi {
  readonly mesh: THREE.InstancedMesh;
  private p = new Float32Array(0);
  private v = new Float32Array(0);
  private vita = new Float32Array(0);
  private prossimo = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private pos = new THREE.Vector3();
  private colore = new THREE.Color();

  constructor(private n: number) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13), mat, n);
    this.mesh.frustumCulled = false;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.vita = new Float32Array(n);
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, this.colore.set(ARCOBALENO[i % ARCOBALENO.length]));
  }

  lancia(x: number, y: number, z: number, quante: number, forza: number): void {
    for (let k = 0; k < quante; k++) {
      const i = this.prossimo;
      this.prossimo = (this.prossimo + 1) % this.n;
      const a = Math.random() * Math.PI * 2;
      const su = 0.3 + Math.random();
      this.p.set([x, y, z], i * 3);
      this.v.set([Math.cos(a) * forza * Math.random(), su * forza, Math.sin(a) * forza * Math.random()], i * 3);
      this.vita[i] = 0.8 + Math.random() * 0.7;
    }
  }

  aggiorna(dt: number): void {
    for (let i = 0; i < this.n; i++) {
      const vivo = this.vita[i] > 0;
      if (vivo) {
        this.vita[i] -= dt;
        this.v[i * 3 + 1] -= 6 * dt;
        for (let k = 0; k < 3; k++) this.p[i * 3 + k] += this.v[i * 3 + k] * dt;
      }
      const sc = vivo ? Math.min(1, this.vita[i] * 2) : 0;
      this.pos.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]);
      this.q.setFromAxisAngle(this.s.set(0, 1, 0), this.vita[i] * 8);
      this.m.compose(this.pos, this.q, this.s.setScalar(sc));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class ScenaLivello {
  readonly renderer: THREE.WebGPURenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  /** dove guarda la telecamera (radianti): serve per tradurre la levetta */
  dirCamera = Math.PI;
  private modelli = new Map<NomeModello, THREE.Object3D>();
  private figureCreature: THREE.Group[] = [];
  private figureGuardie: FiguraGuardia[] = [];
  private bolle: THREE.InstancedMesh;
  private stelle: THREE.InstancedMesh;
  private scoppi = new Scoppi(400);
  private soundSystem = new THREE.Group();
  private casse: THREE.MeshLambertMaterial;
  private cuore!: THREE.Mesh;
  private glitter: THREE.InstancedMesh;
  private m = new THREE.Matrix4();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.scene.background = new THREE.Color(COLORI.notte);
    this.scene.fog = new THREE.Fog(COLORI.cielo, 35, 150);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 400);

    this.scene.add(new THREE.HemisphereLight(COLORI.perla, COLORI.cielo, 2.2));
    const sole = new THREE.DirectionalLight(COLORI.alba, 2.2);
    sole.position.set(-30, 40, -20);
    this.scene.add(sole);

    this.costruisciDeserto();
    this.casse = new THREE.MeshLambertMaterial({ color: COLORI.notte, emissive: COLORI.magenta, emissiveIntensity: 0.25 });
    this.costruisciSoundSystem();

    const vetro = new THREE.MeshBasicMaterial({ color: COLORI.acqua, transparent: true, opacity: 0.75, fog: false });
    this.bolle = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 12, 8), vetro, 120);
    const oro = new THREE.MeshBasicMaterial({ color: COLORI.oro, fog: false });
    this.stelle = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.24), oro, 120);
    for (const m of [this.bolle, this.stelle]) {
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
    }
    this.scene.add(this.scoppi.mesh);

    // glitter sopra la festa: cresce con l'energia
    const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.glitter = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1), gm, 500);
    const caso = mulberry(5);
    for (let i = 0; i < 500; i++) {
      const a = caso() * Math.PI * 2;
      const r = 0.5 + caso() * 8; // sopra la festa, lontano dalla telecamera
      this.m.makeTranslation(Math.cos(a) * r, 4 + caso() * 9, Math.sin(a) * r);
      this.glitter.setMatrixAt(i, this.m);
      this.glitter.setColorAt(i, new THREE.Color(ARCOBALENO[i % ARCOBALENO.length]));
    }
    this.glitter.count = 60;
    this.scene.add(this.glitter);
  }

  /** Carica i modelli GLB fatti con gli script Blender (3dmodels/famiglia/livello1.py). */
  async carica(): Promise<void> {
    const loader = new GLTFLoader();
    await Promise.all(
      MODELLI.map(async (nome) => {
        const g = await loader.loadAsync(`${import.meta.env.BASE_URL}modelli/${nome}.glb`);
        this.modelli.set(nome, g.scene);
      }),
    );
  }

  private copia(nome: NomeModello): THREE.Object3D {
    return this.modelli.get(nome)!.clone();
  }

  /** Prepara le figure per un livello nuovo (si richiama a ogni partita). */
  /** id del giocatore su questo schermo: la telecamera segue lui e il suo anello è d'oro */
  private mio = '';

  prepara(l: Livello, mio?: string, nomi: Record<string, string> = {}): void {
    this.mio = mio ?? giocatore(l).id;
    for (const f of this.figureCreature) this.scene.remove(f);
    for (const f of this.figureGuardie) this.scene.remove(f.radice);
    this.figureCreature = l.creature.map((c) => {
      const g = new THREE.Group();
      g.add(this.copia(MODELLO_DI[c.tipo]));
      if (c.giocatore) {
        const colore = c.id === this.mio ? COLORI.oro : COLORI.acqua;
        g.add(anelloGiocatore(colore));
        // il puntatore con il nome, sopra la testa: così gli amici si riconoscono (richiesta di Leo)
        if (nomi[c.id]) g.add(etichetta(nomi[c.id], colore, c.tipo === 'dino' ? 2.3 : 2.8));
      }
      this.scene.add(g);
      return g;
    });
    this.figureGuardie = l.guardie.map((gu) => {
      const radice = new THREE.Group();
      const guardia = this.copia('guardia');
      const convertite = CONVERTITE.map((n) => {
        const o = this.copia(n);
        o.visible = false;
        return o;
      });
      radice.add(guardia, ...convertite);
      // barra della conversione sopra la testa: si riempie di rosa a ogni colpo
      const barra = new THREE.Group();
      const fondo = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.14), new THREE.MeshBasicMaterial({ color: COLORI.notte, fog: false }));
      const riempi = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.1), new THREE.MeshBasicMaterial({ color: COLORI.rosa, fog: false }));
      riempi.position.z = 0.01;
      barra.add(fondo, riempi);
      barra.position.y = 2.25;
      radice.add(barra);
      this.scene.add(radice);
      void gu;
      return { radice, guardia, convertite, barra, riempi };
    });
    const p = giocatore(l, this.mio);
    this.dirCamera = p.dir;
  }

  ridimensiona(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /**
   * segui = true: la telecamera si rimette piano dietro la creatura.
   * segui = false (mentre si tiene premuto): la telecamera non gira, così "destra" sullo schermo resta destra.
   * Se girasse insieme alla creatura, tenendo il dito a destra si girerebbe in tondo e sembrerebbe tutto al contrario.
   */
  disegna(l: Livello, dt: number, segui = true): void {
    // famiglia: saltella quando si muove (piccoli salti, come da progressione)
    l.creature.forEach((c, i) => {
      const f = this.figureCreature[i];
      f.position.set(c.x, c.inMoto ? Math.abs(Math.sin(c.passo)) * 0.35 : 0, c.z);
      f.rotation.y = c.dir;
      if (l.esito === 'vittoria') f.position.y = Math.abs(Math.sin(l.t * 5 + i)) * 0.5;
    });

    // guardie: marciano, smontano tremando, convertite ballano
    l.guardie.forEach((g, i) => {
      const f = this.figureGuardie[i];
      const conv = g.stato === 'convertita';
      f.guardia.visible = !conv;
      f.convertite.forEach((o, k) => (o.visible = conv && k === g.variante));
      f.radice.position.set(g.x, 0, g.z);
      f.radice.rotation.set(0, g.dir, 0);
      if (g.stato === 'marcia') {
        f.radice.position.y = Math.abs(Math.sin(g.passo)) * 0.08;
        f.radice.rotation.z = Math.sin(g.passo) * 0.04;
      } else if (g.stato === 'smonta') {
        f.radice.rotation.z = Math.sin(g.passo * 2) * 0.12;
      } else {
        f.radice.position.y = Math.abs(Math.sin(g.passo)) * 0.3;
        f.radice.rotation.y = g.dir + Math.sin(g.passo * 0.5) * 0.8;
      }
      const lampo = g.colpitaDa < 0.12 ? 1.15 : 1;
      f.radice.scale.setScalar(lampo);
      f.barra.visible = !conv && g.conversione > 0;
      f.riempi.scale.x = Math.max(0.001, g.conversione);
      f.riempi.position.x = -(1 - g.conversione) / 2;
      f.barra.quaternion.copy(this.camera.quaternion);
      f.barra.quaternion.premultiply(f.radice.quaternion.clone().invert());
    });

    // colpi: bolle del dino, stelline del pony
    let nb = 0;
    let ns = 0;
    for (const c of l.colpi) {
      const mesh = c.tipo === 'dino' ? this.bolle : this.stelle;
      const k = c.tipo === 'dino' ? nb++ : ns++;
      if (k >= mesh.instanceMatrix.count) continue;
      this.m.makeRotationY(l.t * 10);
      this.m.setPosition(c.x, c.y, c.z);
      mesh.setMatrixAt(k, this.m);
    }
    this.bolle.count = Math.min(nb, 120);
    this.stelle.count = Math.min(ns, 120);
    this.bolle.instanceMatrix.needsUpdate = true;
    this.stelle.instanceMatrix.needsUpdate = true;

    // effetti dagli eventi delle regole
    for (const e of l.eventi) {
      if (e.tipo === 'colpo') this.scoppi.lancia(e.x, 1.4, e.z, 6, 2.5);
      if (e.tipo === 'conversione') this.scoppi.lancia(e.x, 1.2, e.z, 90, 5);
    }
    this.scoppi.aggiorna(dt);

    // il sound system: si accende con l'energia, si abbassa se lo smontano
    this.casse.emissiveIntensity = 0.25 + l.energia * 1.6 + (l.energia > 0 ? Math.max(0, Math.sin(l.t * 8)) * 0.4 * l.energia : 0);
    this.cuore.position.y = 1.5 + l.festa * 3.5;
    this.cuore.rotation.y += dt * (0.5 + l.energia * 4);
    this.cuore.scale.setScalar(0.6 + l.festa * 0.4 + l.energia * 0.3);
    this.glitter.count = Math.round(60 + l.energia * 440);
    this.glitter.rotation.y += dt * (0.05 + l.energia * 0.4);

    // telecamera in terza persona da dietro, che segue con calma la direzione della creatura
    const p = giocatore(l, this.mio);
    const d = Math.atan2(Math.sin(p.dir - this.dirCamera), Math.cos(p.dir - this.dirCamera));
    if (segui) this.dirCamera += d * Math.min(1, dt * 1.5);
    const verticale = this.camera.aspect < 1;
    const dietro = verticale ? 9 : 7;
    const alto = verticale ? 5 : 3.6;
    this.camera.position.set(p.x - Math.sin(this.dirCamera) * dietro, alto, p.z - Math.cos(this.dirCamera) * dietro);
    this.camera.lookAt(p.x + Math.sin(this.dirCamera) * 5, 1.2, p.z + Math.cos(this.dirCamera) * 5);

    this.renderer.render(this.scene, this.camera);
  }

  private costruisciDeserto(): void {
    // sabbia pastello: più calda al centro, più viola verso l'orizzonte
    const geo = new THREE.CircleGeometry(160, 64, 0, Math.PI * 2);
    const pos = geo.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const vicino = new THREE.Color(COLORI.alba);
    const lontano = new THREE.Color(COLORI.cristallo);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      c.copy(vicino).lerp(lontano, Math.min(1, r / 70));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const suolo = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    suolo.rotation.x = -Math.PI / 2;
    this.scene.add(suolo);

    // il bordo dell'arena: un anello di luce, per capire fin dove si può andare
    const bordo = new THREE.Mesh(
      new THREE.RingGeometry(REGOLE.raggioArena + 0.6, REGOLE.raggioArena + 1, 96),
      new THREE.MeshBasicMaterial({ color: COLORI.rosa, transparent: true, opacity: 0.5 }),
    );
    bordo.rotation.x = -Math.PI / 2;
    bordo.position.y = 0.02;
    this.scene.add(bordo);

    // montagne di cristallo all'orizzonte e qualche duna
    const caso = mulberry(3);
    const cristallo = new THREE.MeshLambertMaterial({ color: COLORI.lavanda, flatShading: true });
    const scura = new THREE.MeshLambertMaterial({ color: COLORI.cristallo, flatShading: true });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + caso() * 0.2;
      const r = 75 + caso() * 30;
      const h = 14 + caso() * 30;
      const m = new THREE.Mesh(new THREE.ConeGeometry(6 + caso() * 10, h, 5 + Math.floor(caso() * 3)), i % 3 ? scura : cristallo);
      m.position.set(Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r);
      m.rotation.y = caso() * 3;
      this.scene.add(m);
    }
    const sabbia = new THREE.MeshLambertMaterial({ color: COLORI.alba });
    for (let i = 0; i < 14; i++) {
      const a = caso() * Math.PI * 2;
      const r = 18 + caso() * 26;
      const duna = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), sabbia);
      duna.scale.set(3 + caso() * 4, 0.6 + caso() * 0.8, 2 + caso() * 3);
      duna.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r);
      this.scene.add(duna);
    }
  }

  private costruisciSoundSystem(): void {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cassa = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.4 + (i % 2) * 0.8, 1.3), this.casse);
      cassa.position.set(Math.cos(a) * 2.4, cassa.geometry.parameters.height / 2, Math.sin(a) * 2.4);
      cassa.rotation.y = -a;
      this.soundSystem.add(cassa);
    }
    this.cuore = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: COLORI.acqua }));
    this.cuore.position.y = 5;
    this.soundSystem.add(this.cuore);
    this.scene.add(this.soundSystem);
  }

  backend(): string {
    const b = (this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
    return b?.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  }
}

/** Etichetta con il nome e una punta verso il basso, sempre girata verso la telecamera e visibile sopra tutto. */
function etichetta(nome: string, colore: number, altezza: number): THREE.Sprite {
  const W = 512;
  const H = 160;
  const tela = document.createElement('canvas');
  tela.width = W;
  tela.height = H;
  const c = tela.getContext('2d')!;
  c.font = '700 64px system-ui, -apple-system, sans-serif';
  const w = Math.min(W - 16, c.measureText(nome).width + 64);
  const x0 = (W - w) / 2;
  const tinta = `#${colore.toString(16).padStart(6, '0')}`;
  c.fillStyle = 'rgba(42, 24, 64, 0.88)';
  c.strokeStyle = tinta;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(x0, 6, w, 100, 50);
  c.fill();
  c.stroke();
  // la punta che indica la creatura
  c.fillStyle = tinta;
  c.beginPath();
  c.moveTo(W / 2 - 22, 108);
  c.lineTo(W / 2 + 22, 108);
  c.lineTo(W / 2, 150);
  c.closePath();
  c.fill();
  c.fillStyle = '#f2dae2';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(nome, W / 2, 58, w - 40);
  const tex = new THREE.CanvasTexture(tela);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, transparent: true }));
  sprite.scale.set(2.4, 0.75, 1);
  sprite.position.y = altezza;
  sprite.renderOrder = 10;
  return sprite;
}

/** Un anello a terra: d'oro sotto la tua creatura ("questo sei tu"), azzurro sotto quelle degli amici. */
function anelloGiocatore(colore: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.95, 40),
    new THREE.MeshBasicMaterial({ color: colore, transparent: true, opacity: 0.85 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
}

/** Numeri casuali ripetibili, così il paesaggio è sempre lo stesso. */
function mulberry(seme: number): () => number {
  let a = seme;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
