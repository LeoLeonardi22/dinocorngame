/*
  INPUT – traduce tastiera e mouse in uno "stato" che il gioco legge.
  Pattern: gli eventi del browser NON muovono direttamente i personaggi.
  Scrivono solo qui; poi, a ogni frame, il gioco legge questo stato.
  Così la logica resta prevedibile e indipendente da quando arrivano gli eventi.

  Pointer Lock: come negli sparatutto, il cursore sparisce e il mouse
  ruota la visuale all'infinito. Si attiva cliccando sul gioco, si esce con Esc.
*/
export const Input = {
  keys: new Set(),     // tasti tenuti premuti adesso (usiamo e.code: indipendente dal layout)
  pressed: new Set(),  // tasti premuti in QUESTO frame (azioni singole: salto, cambio creatura)
  mouseDown: false,
  look: { x: 0, y: 0 }, // movimento del mouse accumulato dall'ultimo frame
  locked: false,

  init(canvas) {
    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code === 'Space') e.preventDefault(); // niente scroll della pagina
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.look.x += e.movementX;
      this.look.y += e.movementY;
    });
    window.addEventListener('mousedown', (e) => { if (e.button === 0 && this.locked) this.mouseDown = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.mouseDown = false; this.keys.clear(); }
    });
  },

  lock(canvas) { canvas.requestPointerLock(); },

  // Direzione WASD come vettore (x = destra, z = avanti), lunghezza max 1
  axis() {
    let x = 0, z = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z -= 1;
    const len = Math.hypot(x, z) || 1; // in diagonale non si va più veloci
    return { x: x / len, z: z / len };
  },

  held(code) { return this.keys.has(code); },
  wasPressed(code) { return this.pressed.has(code); },

  // Chiamato a fine frame
  endFrame() {
    this.pressed.clear();
    this.look.x = 0;
    this.look.y = 0;
  },
};
