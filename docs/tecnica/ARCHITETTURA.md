# Architettura

Proposta del 2026-12-15, **da confermare dopo la prova tecnica** (fase 2). Il confronto completo dei motori è nel
piano di produzione (Claude Doc).

## Stack proposto
- **TypeScript + Vite + Three.js**, con il renderer WebGPU e ripiego automatico su WebGL 2.
- **Interfaccia in HTML e CSS** sopra la scena 3D, con token e componenti da Figma.
- **Ripiego**: Godot 4.7, se il browser dell'iPhone non regge gli eserciti.

## Tre livelli
1. **Nucleo del gioco** (TypeScript puro): eserciti, conversioni, livelli generativi, creature. Non sa nulla di schermi,
   input o rete: così gira uguale da soli, come host o nei test.
2. **Strati che parlano col dispositivo**: disegno 3D, interfaccia, audio, comandi (tocco, tastiera e mouse, gamepad),
   rete.
3. **Involucri**: browser e app web installabile (GitHub Pages) per primo; poi Capacitor (iOS, Android) e Tauri
   (Mac, Windows, Steam), senza store come obiettivo.

## Struttura prevista del repo
```
docs/        documenti (indice in docs/README.md)
src/         il gioco in TypeScript (dalla fase 2)
tests/       test Playwright con screenshot
assets/      ciò che il gioco legge (GLB, audio)
3dmodels/    sorgenti Blender, una sola copia, Git LFS
tools/       script Blender e altri strumenti
index.html, js/, css/, lib/   prototipo v1, finché la fetta verticale non lo sostituisce
```

## Catena dei modelli 3D
Script Python per Blender in `tools/models/` → sorgenti `.blend` in `3dmodels/` → export GLB in `assets/` → gioco.
Blender gira senza finestra (`blender --background --python ...`), come in Orbita. Il connettore di Blender Lab serve
per ispezionare le scene. Forma (Blender leggero per agenti, dicembre 2026) non è ufficiale e non fa animazioni:
solo per bozze di oggetti.
