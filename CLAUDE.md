# DinoCorn: regole per Claude e per gli agenti

Gioco 3D nel browser: la famiglia dei DinoCorn (dinosauri, unicorni e i loro ibridi) difende la festa dalle Guardie e
le converte con armi pacifiche. Tutto ciò che non è codice sta in `docs/` (indice in `docs/README.md`).

## Chi fa cosa
- **Leo non scrive codice.** Dirige, disegna l'interfaccia in Figma, prova sul telefono e prende le decisioni di design.
  Il codice lo scrivono Claude e gli agenti (`.claude/agents/`, elenco in `docs/processo/AGENTI.md`).
- Leo studia UX Engineering: spiega le scelte in parole semplici, in italiano, come a un designer che vuole capire.

## Prima di lavorare
- Leggi `docs/design/DECISIONI_ATTIVE.md` (le decisioni valide, una riga ciascuna) e la parte che ti serve di
  `docs/design/GAME_DESIGN.md`. Apri `DECISIONS.md` solo per il motivo di una decisione.
- Se la richiesta contraddice una decisione registrata, fermati e dillo: non decidi tu.
- **Le scelte di design aperte si chiedono prima del lavoro**, in una riga, non si segnalano dopo (lezione di Orbita).
- **Niente numeri fissi di personaggi o di livelli inventati**: si propongono regole e tipologie, non conteggi.

## Come si lavora (il giro, da `docs/processo/METODO.md`)
1. Pezzi piccoli, ognuno con un test e uno screenshot.
2. Su ogni screenshot la domanda **"si vede, si capisce?"**: cosa vede chi gioca, dove, cosa capisce. Si controlla la
   posizione a schermo, non solo un conteggio.
3. Una prova sul telefono dopo ogni pacchetto, non dopo tre.
4. A fine giro il `delivery-manager` allinea backlog, piano, decisioni e documenti.
5. Ogni decisione nuova: una riga in `DECISIONS.md` (data, decisione, perché, chi) e una in `DECISIONI_ATTIVE.md`.

## Regole fisse
- Prima piattaforma: **un link nel browser** (GitHub Pages). App per telefono e desktop dopo, con la stessa build.
- Multigiocatore **cooperativo**, da 1 a 6 giocatori; niente store, niente guadagni, niente server a pagamento.
- Soglie di prestazioni (da Orbita): almeno 30 fps nel 95% dei fotogrammi sull'iPhone di Leo, 60 come obiettivo;
  livello caricato in meno di 3 secondi; memoria stabile dopo 10 partite di fila.
- Sorgenti 3D in una sola copia in `3dmodels/` (Git LFS); il gioco legge GLB.
- Niente commit su `main`, niente push, niente pubblicazione senza l'ok di Leo. Prima di cancellare un file, chiedi.
- Date assolute (2026-12-15, non "ieri").
