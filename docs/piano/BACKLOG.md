# Backlog di DinoCorn

Aggiornato il 2026-12-15. Si legge dall'alto: **1. dove siamo · 2. prossimo · 3. dopo**.
Il fatto sta in `DEV_PLAN.md`, le decisioni in `../design/DECISIONS.md`.

Stati: ✅ fatto · ▶ prossimo · ○ in fila · 👤 serve una scelta di Leo · ↻ sempre, in parallelo.

## 1. Dove siamo
- Esiste il **prototipo v1** in Three.js (radice del repo): tre forme della famiglia, guardie, conversione, sound
  system che cresce, livelli generativi, tetto di 350 guardie in campo.
- **Fase 1 Fondamenta in corso**: documenti, decisioni e agenti sono pronti in bozza.

## 2. Prossimo — chiudere le Fondamenta
| | Cosa | Chi | Note |
|---|---|---|---|
| ✅ | Bibbia artistica: le quattro scelte di fondo decise da Leo il 2026-12-15 | Leo | Restano *(proposta)* le regole "mai draghi" e la tavolozza in token |
| 👤 | Validare le regole di crescita del prototipo (guardie = 4 × 1,35^(n−1), DinoCorn alato ogni 3 livelli, scudi dal 3, camionette dal 5) | Leo | Ipotesi di Claude, mai confermate |
| ▶ | Libreria Figma: variabili di colore e spaziatura con gli stessi nomi dei token CSS del prototipo | Leo con `ux-ui` | Serve l'app desktop di Figma e il server MCP di Figma (Dev Mode) |
| ○ | Collegare Blender: Blender installato sul Mac, add-on del connettore di Blender Lab | Leo | Per la fase 2 bastano forme semplici; serve dalla fase 3 |
| ○ | Git LFS attivo sul repo per `3dmodels/` | `sviluppo` | `.gitattributes` già pronto |
| ○ | Adattare a DinoCorn le skill `art-bible`, `asset-spec`, `asset-audit` di Orbita | `delivery-manager` | Licenza MIT, prese da Claude-Code-Game-Studios |

## 3. Dopo — fase 2, prova tecnica degli eserciti
| | Cosa | Note |
|---|---|---|
| ✅ | Progetto TypeScript + Vite + Three.js (WebGPU con ripiego WebGL 2) in `app/`, accanto al prototipo | Il prototipo resta giocabile finché la fetta verticale non lo sostituisce |
| ✅ | Scena di prova: 50.001 creature sull'iPhone di Leo, 97% sopra 30 fps, WebGPU (2026-12-15) | Il limite vero non è ancora trovato | Misure sul Mac e sull'iPhone di Leo |
| ✅ | Prova di rete: 3 giocatori, 0,4 kB/s, 21 ms (Leo, 2026-12-15) | Da riprovare con 6 e fuori dalla stessa wifi |
| ✅ | Confronto con Godot: non serve, deciso da Leo il 2026-12-15 | |
| ✅ | Una creatura "eroe" da RPG, per verificare qualità del modello e costo sull'iPhone | Fatta solo con script (`3dmodels/eroe/dinocorn_alato.py`); Leo l'ha provata sul telefono: va bene (2026-12-15) |
| ✅ | Test Playwright con screenshot e la domanda "si vede, si capisce?" (`app/tests/`) | Anche in automatico su GitHub |
| ✅ | Scelta del motore: web, TypeScript + Three.js (Leo, 2026-12-15) | |

## 4. Fase 3 — fetta verticale del livello 1
| | Cosa | Note |
|---|---|---|
| ✅ | Pacchetto 1: scelta della creatura, deserto, sound system, 2 dinosauri e 2 unicorni contro 4 guardie, bolle e stelline, conversione in drag queen, ragazzo con harness, hippie; vittoria e sconfitta; levetta e tasto magia | `livello-1/` (sorgente `app/livello-1/`, `app/src/livello1/`, regole in `app/src/nucleo/livello.ts`); modelli da `3dmodels/famiglia/livello1.py`. Test: `app/tests/livello-1.test.mjs` |
| ✅ | Prova di Leo sul telefono del pacchetto 1 | Esito: comandi unificati (correre = sparare), senza mira assistita |
| ▶ | Prova di Leo del comando unico | |
| ○ | Suoni e musica che cresce con la festa | Agente `audio` |
| ○ | HUD e schermate in Figma | Rimandato da Leo: per ora l'interfaccia la fa Claude |
| ✅ | Nome, sala d'attesa con link e tempo limite, gioco fino a 6 | `app/src/rete/sala.ts`; test in due schede. Da provare tra telefoni veri |
| ○ | Prova con un amico che non conosce il gioco | Cancello della fase 3 |
