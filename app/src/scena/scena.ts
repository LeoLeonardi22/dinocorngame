// La scena 3D della prova: terreno, sound system, eserciti con instancing, scintille, una creatura eroe provvisoria.
// Instancing = una sola chiamata di disegno per migliaia di copie dello stesso modello.

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Esercito } from '../nucleo/esercito';

/** Tavolozza da docs/design/ART_BIBLE.md, sezione 5. */
export const COLORI = {
  notte: 0x2a1840,
  cielo: 0x5a3a6a,
  cristallo: 0x795fb0,
  lavanda: 0xa69eda,
  magenta: 0xc848b9,
  rosa: 0xe693d7,
  perla: 0xf2dae2,
  alba: 0xf1bc9b,
  oro: 0xe8b04a,
  acqua: 0x8fe3e6,
  terra: 0x462622,
  guardia: 0x6b6f7a,
  guardiaScura: 0x3c4048,
};

/** Un pezzo di modello con il suo colore cotto nei vertici, così più pezzi diventano una sola geometria. */
function pezzo(geo: THREE.BufferGeometry, colore: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = geo.toNonIndexed();
  g.translate(x, y, z);
  const c = new THREE.Color(colore);
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}

/** Guardia low poly: gambe, corpo, testa, casco, scudo. Muso verso +Z. */
function geometriaGuardia(): THREE.BufferGeometry {
  return mergeGeometries([
    pezzo(new THREE.BoxGeometry(0.5, 0.7, 0.3), COLORI.guardiaScura, 0, 0.35, 0),
    pezzo(new THREE.BoxGeometry(0.62, 0.75, 0.38), COLORI.guardia, 0, 1.05, 0),
    pezzo(new THREE.BoxGeometry(0.34, 0.34, 0.34), COLORI.alba, 0, 1.62, 0),
    pezzo(new THREE.BoxGeometry(0.42, 0.2, 0.42), COLORI.guardiaScura, 0, 1.84, 0),
    pezzo(new THREE.BoxGeometry(0.55, 0.8, 0.06), COLORI.guardiaScura, 0.1, 1.0, 0.25),
  ])!;
}

/** Membro della famiglia low poly: corpo, collo, testa, corno d'oro, criniera. Muso verso +Z. */
function geometriaFamiglia(): THREE.BufferGeometry {
  const corno = new THREE.ConeGeometry(0.06, 0.35, 5);
  corno.rotateX(Math.PI / 5);
  return mergeGeometries([
    pezzo(new THREE.BoxGeometry(0.5, 0.45, 0.9), COLORI.rosa, 0, 0.55, 0),
    pezzo(new THREE.BoxGeometry(0.22, 0.5, 0.22), COLORI.rosa, 0, 0.95, 0.35),
    pezzo(new THREE.BoxGeometry(0.3, 0.28, 0.42), COLORI.perla, 0, 1.25, 0.48),
    pezzo(corno, COLORI.oro, 0, 1.48, 0.58),
    pezzo(new THREE.BoxGeometry(0.1, 0.45, 0.35), COLORI.acqua, 0, 1.05, 0.2),
    pezzo(new THREE.BoxGeometry(0.4, 0.32, 0.12), COLORI.magenta, 0, 0.2, 0.3),
    pezzo(new THREE.BoxGeometry(0.4, 0.32, 0.12), COLORI.magenta, 0, 0.2, -0.3),
  ])!;
}

/** Scrive posizione e rotazione attorno a Y di ogni creatura direttamente nella matrice dell'istanza. */
function scriviMatrici(mesh: THREE.InstancedMesh, e: Esercito, scala: number): void {
  const m = mesh.instanceMatrix.array as Float32Array;
  for (let i = 0; i < e.count; i++) {
    const a = e.direzione[i];
    const c = Math.cos(a) * scala;
    const s = Math.sin(a) * scala;
    const o = i * 16;
    m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = scala; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0;
    m[o + 12] = e.x[i]; m[o + 13] = e.y[i]; m[o + 14] = e.z[i]; m[o + 15] = 1;
  }
  mesh.count = e.count;
  mesh.instanceMatrix.needsUpdate = true;
}

export class Scena {
  readonly renderer: THREE.WebGPURenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private guardie: THREE.InstancedMesh;
  private famiglia: THREE.InstancedMesh;
  private scintille = new THREE.Group();
  private eroe = new THREE.Group();
  private animazioniEroe: THREE.AnimationMixer | null = null;
  /** "segnaposto" finché il modello vero non è arrivato, poi "glb". */
  modelloEroe: 'segnaposto' | 'glb' = 'segnaposto';
  private soundSystem = new THREE.Group();
  orbita = true;
  private angolo = 0;

  constructor(canvas: HTMLCanvasElement, maxGuardie: number, maxFamiglia: number) {
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene.background = new THREE.Color(COLORI.notte);
    this.scene.fog = new THREE.Fog(COLORI.cielo, 40, 260);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 600);

    this.scene.add(new THREE.HemisphereLight(COLORI.alba, COLORI.cielo, 1.6));
    const sole = new THREE.DirectionalLight(COLORI.perla, 1.4);
    sole.position.set(30, 60, 20);
    this.scene.add(sole);

    const suolo = new THREE.Mesh(
      new THREE.CircleGeometry(400, 48),
      new THREE.MeshLambertMaterial({ color: COLORI.cristallo }),
    );
    suolo.rotation.x = -Math.PI / 2;
    this.scene.add(suolo);

    const materiale = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.guardie = new THREE.InstancedMesh(geometriaGuardia(), materiale, maxGuardie);
    this.famiglia = new THREE.InstancedMesh(geometriaFamiglia(), materiale, maxFamiglia);
    for (const m of [this.guardie, this.famiglia]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
    }

    this.costruisciSoundSystem();
    this.costruisciScintille(1500);
    this.costruisciEroe();
    void this.caricaEroe();
  }

  private costruisciSoundSystem(): void {
    const casse = new THREE.MeshLambertMaterial({ color: COLORI.notte, emissive: COLORI.magenta, emissiveIntensity: 0.35 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cassa = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3 + (i % 2), 1.6), casse);
      cassa.position.set(Math.cos(a) * 3, 1.5, Math.sin(a) * 3);
      this.soundSystem.add(cassa);
    }
    const cristallo = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.4),
      new THREE.MeshBasicMaterial({ color: COLORI.acqua }),
    );
    cristallo.position.y = 5;
    this.soundSystem.add(cristallo);
    this.scene.add(this.soundSystem);
  }

  /** Scintille e glitter: tanti piccoli cristalli luminosi in una sola istanza, come costo di prova degli effetti. */
  private costruisciScintille(n: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.12), mat, n);
    const m = new THREE.Matrix4();
    let seme = 7;
    const caso = () => ((seme = (seme * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < n; i++) {
      const a = caso() * Math.PI * 2;
      const r = 2 + caso() * 30;
      m.makeTranslation(Math.cos(a) * r, 0.5 + caso() * 12, Math.sin(a) * r);
      mesh.setMatrixAt(i, m);
      if (i % 3 === 0) mesh.setColorAt(i, new THREE.Color(COLORI.rosa));
      else if (i % 3 === 1) mesh.setColorAt(i, new THREE.Color(COLORI.acqua));
      else mesh.setColorAt(i, new THREE.Color(COLORI.oro));
    }
    this.scintille.add(mesh);
    this.scene.add(this.scintille);
  }

  /** Eroe provvisoria: il DinoCorn alato a grandi forme, finché non arriva il modello vero. */
  private costruisciEroe(): void {
    const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 2.6), mat(COLORI.perla));
    corpo.position.y = 1.6;
    const collo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2, 0.5), mat(COLORI.perla));
    collo.position.set(0, 2.9, 1.1);
    collo.rotation.x = 0.35;
    const testa = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.9), mat(COLORI.perla));
    testa.position.set(0, 3.9, 1.6);
    const corno = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 6), new THREE.MeshBasicMaterial({ color: COLORI.oro }));
    corno.position.set(0, 4.4, 1.85);
    corno.rotation.x = 0.6;
    const ali = new THREE.Mesh(new THREE.BoxGeometry(5, 0.08, 1.4), mat(COLORI.rosa));
    ali.position.set(0, 2.4, 0.1);
    for (let i = 0; i < 4; i++) {
      const zampa = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), mat(COLORI.alba));
      zampa.position.set(i % 2 ? 0.45 : -0.45, 0.55, i < 2 ? 0.8 : -0.8);
      this.eroe.add(zampa);
    }
    this.eroe.add(corpo, collo, testa, corno, ali);
    this.scene.add(this.eroe);
  }

  /**
   * Il DinoCorn alato vero: un GLB fatto con lo script Blender in 3dmodels/eroe/.
   * Arriva dopo l'avvio (la prova parte subito con il segnaposto) e prende il suo posto.
   */
  private async caricaEroe(): Promise<void> {
    try {
      const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}modelli/dinocorn-alato.glb`);
      const modello = gltf.scene;
      modello.scale.setScalar(0.75); // alto circa 4,7 m, come il segnaposto
      modello.traverse((o) => (o.frustumCulled = false)); // la mesh con scheletro si muove fuori dal suo riquadro
      this.eroe.clear();
      this.eroe.add(modello);
      this.animazioniEroe = new THREE.AnimationMixer(modello);
      const volo = gltf.animations.find((a) => a.name === 'volo');
      if (volo) this.animazioniEroe.clipAction(volo).play();
      this.modelloEroe = 'glb';
    } catch (e) {
      console.warn('[eroe] modello non caricato, resta il segnaposto', e);
    }
  }

  ridimensiona(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /** Aggiorna eserciti, eroe e telecamera in terza persona da dietro, poi disegna. */
  disegna(guardie: Esercito, famiglia: Esercito, dt: number, t: number): void {
    scriviMatrici(this.guardie, guardie, 1);
    scriviMatrici(this.famiglia, famiglia, 1.1);

    if (this.orbita) this.angolo += dt * 0.12;
    // l'eroe gira attorno al sound system guardando il centro; la telecamera sta dietro e sopra
    const r = 24;
    const ex = Math.sin(this.angolo) * r;
    const ez = Math.cos(this.angolo) * r;
    this.animazioniEroe?.update(dt);
    this.eroe.position.set(ex, 1.2 + Math.sin(t * Math.PI * 2) * 0.25, ez); // in volo: sale quando le ali battono
    this.eroe.rotation.y = Math.atan2(-ex, -ez);
    // in verticale (telefono) la telecamera si allontana, se no l'eroe copre l'esercito
    const verticale = this.camera.aspect < 1;
    const dietro = verticale ? 15 : 9;
    this.camera.position.set(ex + Math.sin(this.angolo) * dietro, verticale ? 9 : 6.5, ez + Math.cos(this.angolo) * dietro);
    this.camera.lookAt(ex * 0.3, 2.5, ez * 0.3);

    this.scintille.rotation.y = t * 0.08;
    this.soundSystem.children[6].rotation.y = t;

    this.renderer.render(this.scene, this.camera);
  }

  /** "WebGPU" o "WebGL 2": il renderer sceglie da solo e ripiega se il browser non ha WebGPU. */
  backend(): string {
    const b = (this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
    return b?.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  }
}
