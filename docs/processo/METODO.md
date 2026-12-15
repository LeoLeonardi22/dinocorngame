# Il metodo di lavoro

Ripreso da Orbita (`LeoLeonardi22/orbita-mobile`, `docs/piano/RETROSPETTIVA.md`), con le correzioni che Orbita stesso
ha segnato.

## Il giro tipico
1. Leo porta una richiesta (al coordinatore, in Claude).
2. **Le scelte di design aperte si chiedono prima**, in una riga.
3. `sviluppo`, `creature-mondi`, `ux-ui` o `audio` costruiscono, a pezzi piccoli.
4. `test` verifica: test automatici, screenshot, domanda **"si vede, si capisce?"** con la posizione a schermo.
5. `prestazioni` misura, quando il pezzo tocca eserciti o scena.
6. Leo prova sul telefono: **un giro di feedback dopo ogni pacchetto**.
7. `delivery-manager` allinea backlog, dev plan, decisioni e documenti.
8. A fine iterazione, una sezione in `../piano/RETROSPETTIVA.md`.

## Rapporto di ogni pezzo
- Cosa è cambiato (file).
- Test fatti e risultato.
- Screenshot con la risposta a "si vede, si capisce?": cosa vede chi gioca, dove, cosa capisce.
- Decisioni prese o da prendere.

## Passaggi fra chat
Il contesto vive nei documenti. Prima di chiudere una sessione lunga: `handoff:save`; per riprendere: `handoff:pickup`.

## Regole
- Niente commit su `main` né pubblicazione senza l'ok di Leo; si lavora su un branch con una pull request.
- Test in gruppi da meno di 30 minuti; la suite intera solo prima di una versione importante.
