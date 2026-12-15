# Bibbia artistica di DinoCorn — BOZZA da validare con Leo

Stato: bozza scritta da Claude il 2026-12-15, raccogliendo il concept, le tre immagini di riferimento di Leo e i
token del prototipo. **Nulla qui è deciso** finché Leo non lo conferma; le domande sono in fondo.

## 1. Il tono in una frase
Una festa psichedelica e tenerissima che vince contro un esercito grigio: colore, luce e musica che si allargano su
deserti e montagne.

## 2. Contrasto fra i due eserciti
| | DinoCorn e convertiti | Guardie |
|---|---|---|
| Colori | Neon saturi: rosa, ciano, lime, viola; oro sui corni | Blu notte, grigi, nero opaco |
| Luce | Emettono luce (occhi, corni, cristalli, laser) | Non emettono luce, riflettono poco |
| Forme | Tonde, morbide, curve, piastre di cristallo | Squadrate, rigide, caschi e scudi |
| Movimento | Saltellano, ballano a tempo | Marciano in riga |
La conversione è il passaggio visibile da una colonna all'altra: la guardia si "ammorbidisce" e si colora.

## 3. Riferimenti di Leo
Ibridi alati con corni dorati e piastre di cristallo; isole fluttuanti; castelli di cristallo; galassia; cannoni laser
sulla schiena. Le immagini sono nel concept: https://claude.ai/artifact/5uaaJhYLgmqpdqHszn68aU

## 4. Tavolozza (i token del prototipo, da portare in Figma con gli stessi nomi)
| Token | Valore | Uso |
|---|---|---|
| `--c-night` | #120a24 | Cielo e fondo dell'interfaccia |
| `--c-ink` | #f6f0ff | Testo |
| `--c-muted` | #b9a8de | Testo secondario |
| `--c-neon-pink` | #ff4fd8 | Famiglia, colpi, accento principale |
| `--c-neon-cyan` | #3ff2ff | Famiglia, cristalli |
| `--c-neon-lime` | #b6ff3b | Energia del sound system |
| `--c-guard` | #2b3a67 | Guardie |
| `--c-surface` | rgba(24, 12, 48, 0.82) | Pannelli dell'interfaccia |
Spaziature: `--space-1` 4px, `--space-2` 8px, `--space-3` 16px, `--space-4` 24px.

## 5. Stile 3D (proposta)
- Low poly con colori piatti e parti luminose, come il prototipo: leggero per eserciti enormi e coerente fra
  creature generate da script.
- Le creature di una tipologia condividono lo scheletro e variano per proporzioni, colori e accessori: varietà senza
  modelli nuovi.
- Da lontano bastano sagome riconoscibili dal colore e dalla luce.

## 6. Interfaccia
- Testo vero in HTML sopra il 3D, leggibile sul telefono; contrasto almeno AA (verifica con `accessibility-review`).
- Componenti disegnati in Figma, collegati al codice con Code Connect.

## Domande per Leo
- [ ] Low poly con luci neon ti va, o vuoi qualcosa di più dettagliato o più "dipinto"?
- [ ] La tavolozza del prototipo è giusta come base?
- [ ] Le guardie convertite tengono qualcosa della divisa (un casco decorato, un manganello di fiori) o cambiano del tutto?
- [ ] Cosa **non** deve mai sembrare DinoCorn (un gioco per bambini piccoli? un gioco di guerra?)
