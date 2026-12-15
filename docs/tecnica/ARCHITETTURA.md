# Architettura

Motore **confermato da Leo il 2026-12-15** dopo la prova tecnica sull'iPhone. Il confronto completo dei motori è nel
piano di produzione (Claude Doc).

## Stack proposto
- **TypeScript + Vite + Three.js**, con il renderer WebGPU e ripiego automatico su WebGL 2.
- **Interfaccia in HTML e CSS** sopra la scena 3D, con token e componenti da Figma.
- **Godot**: era il ripiego; non serve più (50.001 creature sull'iPhone di Leo, vedi PRESTAZIONI.md).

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
app/         il gioco in TypeScript (dalla fase 2): app/src/nucleo (logica pura), app/src/scena (3D),
             app/tests (Playwright con screenshot); comandi in app/package.json
prova-eserciti/  build della prova tecnica, pubblicata da GitHub Pages così com'è
assets/      ciò che il gioco legge (GLB, audio)
3dmodels/    sorgenti Blender, una sola copia, Git LFS
tools/       script Blender e altri strumenti
index.html, js/, css/, lib/   prototipo v1, finché la fetta verticale non lo sostituisce
```

## Catena dei modelli 3D

Per le creature "eroe" da RPG (proposta, da provare nella fase 2):
1. **Midjourney** (account di Leo): concept e scheda della creatura da più lati (fronte, lato, retro, tre quarti), nella tavolozza della bibbia artistica.
2. **Da immagine a 3D**: uno strumento che trasforma la scheda in un modello di base (da scegliere nella fase 2).
3. **Blender, guidato da Claude con script**: pulizia, riduzione dei poligoni, scheletro, animazioni, materiali iridescenti, versioni a meno dettaglio per l'esercito lontano, export GLB.

Per mondo, oggetti semplici e varianti dell'esercito resta la catena a script qui sotto.

Script Python per Blender in `tools/models/` → sorgenti `.blend` in `3dmodels/` → export GLB in `assets/` → gioco.
Blender gira senza finestra (`blender --background --python ...`), come in Orbita. Il connettore di Blender Lab serve
per ispezionare le scene. Forma (Blender leggero per agenti, dicembre 2026) non è ufficiale e non fa animazioni:
solo per bozze di oggetti.
