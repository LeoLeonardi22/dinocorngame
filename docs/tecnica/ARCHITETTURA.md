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

Per le creature "eroe" da RPG:
1. **Midjourney** (account di Leo): concept e scheda della creatura da più lati (fronte, lato, retro, tre quarti), nella tavolozza della bibbia artistica.
2. **Modello di base fatto da script** (scelta del 2026-12-15: Meshy e simili sono a pagamento, niente spese).
   Il corpo è fatto di metaball (sfere che si fondono in una pelle liscia) lungo colonna, zampe e testa; corno,
   criniera, cristalli, finimenti e ali di piume sono pezzi disposti da regole. Primo esempio:
   `3dmodels/eroe/dinocorn_alato.py`. Se un giorno servirà più dettaglio, si proverà un modello aperto e gratuito da
   immagine a 3D fatto girare da Claude.
3. **Blender, guidato da Claude con script**: pulizia, riduzione dei poligoni, scheletro, animazioni, materiali iridescenti, versioni a meno dettaglio per l'esercito lontano, export GLB.

Per mondo, oggetti semplici e varianti dell'esercito resta la catena a script qui sotto.

Script Python per Blender in `3dmodels/<cosa>/` → sorgenti `.blend` in `3dmodels/` (Git LFS) → GLB in `app/public/modelli/`
(file normale, non LFS: GitHub Pages non serve i file LFS) → gioco.
Senza Blender installato lo script gira anche con il modulo Python `bpy` (`pip install bpy`, Python 3.13).
Blender gira senza finestra (`blender --background --python ...`), come in Orbita. Il connettore di Blender Lab serve
per ispezionare le scene. Forma (Blender leggero per agenti, dicembre 2026) non è ufficiale e non fa animazioni:
solo per bozze di oggetti.
