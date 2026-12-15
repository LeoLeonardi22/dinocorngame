> **Il progetto DinoCorn**: tutti i documenti (piano, decisioni, design, metodo, agenti) sono in [`docs/`](docs/README.md); le regole per Claude in [`CLAUDE.md`](CLAUDE.md). Livello 1 giocabile: [`livello-1/`](livello-1/). Prova tecnica degli eserciti: [`prova-eserciti/`](prova-eserciti/) (sorgente di entrambi in `app/`). Qui sotto, il prototipo v1.

# DinoCorn 3D · prototipo giocabile

Prima versione giocabile in 3D, nel browser, con **Three.js** (HTML + CSS + JavaScript, nessuno strumento di build).

## Come farlo partire da VS Code

1. Apri la cartella `prototipo` in VS Code.
2. Installa l'estensione **Live Server** (di Ritwick Dey).
3. Clic destro su `index.html` → **Open with Live Server**.
4. Si apre il browser: clicca **Fai partire la festa**.

> Perché serve un server e non basta il doppio clic? Il gioco usa i **moduli ES** (`import` / `export`). Per sicurezza i browser non li caricano da `file://`, solo da `http://`. Live Server è un mini server locale che si ricarica da solo a ogni salvataggio: comodissimo per imparare.
>
> Alternativa da terminale: `python3 -m http.server` dentro la cartella, poi apri `http://localhost:8000`.

## Comandi

| Tasto | Azione |
|---|---|
| W A S D | muoversi (relativo a dove guardi) |
| Mouse | guardare e mirare (il cursore sparisce; Esc per uscire) |
| Clic (tieni premuto) | sparare |
| Spazio | saltare · in volo: salire |
| Shift | in volo: scendere |
| V | prima / terza persona |
| Q / E | passare a un'altra creatura della famiglia |
| M | musica on/off |

Nel menu c'è la **modalità prova** per partire subito in volo sul DinoCorn alato.

## Cosa c'è in questa versione

- **Tre forme della famiglia**, dalla più piccola alla più potente:
  - *Piccolo dino*: lento, piccoli salti, spara bolle laser rosa.
  - *Pony unicorno*: più veloce, salta più in alto, spara **stelline dagli occhi**.
  - *DinoCorn alato*: vola, sbatte le ali, spara un **raggio arcobaleno continuo dagli occhi** che converte tutte le guardie sulla sua linea.
- **Guardie**: agenti, agenti con scudo (dal livello 3), camionette (dal livello 5). Camminano verso il sound system e lo smontano.
- **Conversione, niente uccisioni**: ogni colpo "ammorbidisce" la guardia, che diventa sempre più rosa. Quando cede si trasforma in drag queen, ragazzo con harness o hippie, che balla a tempo e difende la festa. Una camionetta diventa un furgone arcobaleno della festa.
- **Il sound system cresce** con ogni convertito, e la musica psytrance (generata dal codice, senza file audio) aggiunge strati.
- **Livelli generativi**: niente liste scritte a mano, solo regole (vedi sotto).

## Struttura del codice (e perché)

```
prototipo/
├── index.html        impalcatura: canvas 3D + interfaccia HTML sopra
├── css/style.css     stile dell'interfaccia, con design token
├── lib/              Three.js salvato in locale (funziona offline)
└── js/
    ├── main.js       il "direttore": game loop, livelli, telecamera, HUD
    ├── config.js     TUTTI i numeri del gioco (velocità, colori, regole)
    ├── input.js      tastiera e mouse → uno stato letto a ogni frame
    ├── world.js      deserto, montagne di cristallo, cielo, sound system
    ├── models.js     i modelli 3D low poly costruiti con forme base
    ├── actors.js     comportamento: alleati, guardie, spari, particelle
    ├── level.js      le regole generative dei livelli
    └── audio.js      la musica sintetizzata con Web Audio API
```

Le idee chiave, utili anche fuori dai giochi:

1. **Separare dati, aspetto e comportamento.** `config.js` contiene i dati, `models.js` l'aspetto, `actors.js` il comportamento. Vuoi un dino più veloce? Cambi un numero in `config.js`, non tocchi la logica. Vuoi modelli più belli fatti in Blender o Spline? Sostituisci le funzioni in `models.js` rispettando le stesse convenzioni (piedi a y = 0, muso verso −Z).
2. **Design token.** Le variabili CSS in `style.css` (`--c-neon-pink`, `--space-3`…) sono l'equivalente delle *Variables* di Figma. Se in Figma crei le stesse variabili con gli stessi nomi, design e codice parlano la stessa lingua.
3. **Interfaccia in HTML, mondo in WebGL.** L'HUD è testo vero sopra il canvas: accessibile (`role="progressbar"`, `role="status"`) e stilizzabile. È qui che il lavoro di UX Engineering si vede di più: puoi disegnare l'HUD in Figma e tradurlo in CSS quasi 1:1.
4. **Il game loop.** In `main.js` la funzione `loop()` gira ~60 volte al secondo: legge l'input, aggiorna tutto, disegna. Ogni movimento è moltiplicato per `dt` (il tempo passato dall'ultimo frame), così il gioco va uguale su schermi a 60 o 144 Hz.
5. **Input come stato.** Gli eventi del browser non muovono i personaggi: scrivono in `Input`, e il gioco lo legge a ogni frame. Logica più prevedibile e facile da testare.
6. **Moduli ES.** Ogni file dichiara cosa importa e cosa esporta: niente variabili globali, dipendenze esplicite. È lo stesso modello di React, Vue e di quasi tutto il front end moderno.

## Regole di crescita (ipotesi da validare insieme)

Tutte in `config.js` → `levels`, e in `level.js`:

- **Guardie al livello n** = 4 × 1,35^(n−1). Al livello 1 sono 4, poi crescono sempre più in fretta: al 20 sono già centinaia.
- **La famiglia cresce da sola**: ogni guardia convertita resta per sempre nell'esercito.
- **Ogni livello arriva un nuovo membro**: un DinoCorn alato ogni 3 livelli, altrimenti un piccolo dino o pony.
- **Tipologie di guardie** sbloccate per livello: agenti dal 1, scudi dal 3, camionette dal 5. Le più semplici restano la maggioranza.
- **Tetto tecnico**: al massimo 350 guardie in campo insieme, per non bloccare il browser. Le battaglie davvero enormi richiederanno l'*instancing* di Three.js (un solo disegno per migliaia di copie): è un ottimo prossimo passo.

## Esperimenti da fare

Apri la console del browser (F12) mentre giochi:

- `game.party = 60; game.sound.setParty(60)` → sound system gigante e musica piena
- `game.sound.energy = 100` → ricarica il sound system
- In `config.js` cambia `forms.pony.jump` o `guardGrowth` e salva: Live Server ricarica da solo.
