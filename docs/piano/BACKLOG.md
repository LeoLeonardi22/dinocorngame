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
| ▶ | Scena di prova: fatta (`prova-eserciti/`); manca la misura di Leo sull'iPhone e sul Mac. Animazione ancora calcolata sul processore: se non regge, si sposta sulla GPU | Misure sul Mac e sull'iPhone di Leo |
| ▶ | Prova di rete: fatta (bottone "Invita amici", due modi a confronto, test in due schede); manca la prova di Leo con più telefoni | `../tecnica/MULTIGIOCATORE.md` |
| ✅ | Confronto con Godot: non serve, deciso da Leo il 2026-12-15 | |
| ○ | Una creatura "eroe" a piena definizione da RPG, per verificare qualità del modello e costo sull'iPhone | Catena da provare: scheda della creatura con Midjourney (Leo), modello di base da immagine a 3D, rifinitura in Blender (`../tecnica/ARCHITETTURA.md`) |
| ✅ | Test Playwright con screenshot e la domanda "si vede, si capisce?" (`app/tests/`) | Anche in automatico su GitHub |
| ✅ | Scelta del motore: web, TypeScript + Three.js (Leo, 2026-12-15) | |
