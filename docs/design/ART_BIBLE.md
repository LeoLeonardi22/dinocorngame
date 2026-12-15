# Bibbia artistica di DinoCorn

Stato al 2026-12-15: le quattro scelte di fondo sono **decise da Leo** (sezione 1). Il resto è una proposta di Claude
costruita su quelle scelte e sulle tre immagini di riferimento; ciò che non è ancora confermato è segnato *(proposta)*.

## 1. Decisioni di Leo (2026-12-15)
| Tema | Decisione |
|---|---|
| Definizione | Come un RPG con un eroe, stile Final Fantasy: creature ricche e definite, magie piene di scintille e glitter, laser spettacolari |
| Tavolozza | Quella delle tre immagini di riferimento |
| Guardie convertite | Trasformazione completa: della divisa non resta niente |
| Cosa non deve mai sembrare | **Draghi** |

## 2. Il tono in una frase
Una festa psichedelica e tenerissima che vince contro un esercito grigio, raccontata con la spettacolarità di un RPG
fantasy: luce, glitter e musica che si allargano su deserti, montagne e isole di cristallo.

## 3. Mai draghi: come si evita
Il rischio è reale: un dinosauro con le ali e un corno può sembrare un drago. Regole *(proposta)*:
- **Ali sempre piumate**, bianche, rosa e oro come nei riferimenti; mai ali da pipistrello con la membrana.
- **Corno da unicorno** a spirale dorata sulla fronte; mai corna ricurve all'indietro né creste spinose sulla testa.
- **Criniera arcobaleno** e muso sorridente, occhi grandi; mai fauci aperte minacciose, mai fuoco dalla bocca.
- I colpi escono dagli **occhi** o dai cannoni di cristallo, come raggi e stelline: mai fiamme.
- Pose da festa (saltelli, danza, volo morbido), mai pose da predatore.

## 4. Definizione: un eroe da RPG in un esercito enorme
La definizione da RPG e le battaglie con migliaia di creature tirano in direzioni opposte. La soluzione *(proposta)* è
a livelli, come fanno i giochi con grandi eserciti:
- **La tua creatura e quelle vicine**: modello ricco, scaglie iridescenti, piume, gioielli e finimenti d'oro, cristalli
  che brillano, scintille e glitter nelle magie.
- **L'esercito a media distanza**: stesse forme, meno dettagli, stessi colori.
- **L'esercito lontano**: sagome e luci, riconoscibili dal colore.
- Gli effetti (glitter, scintille, raggi arcobaleno) sono **particelle sulla GPU**: costano poco anche se sono tante.
La prova tecnica (fase 2) verifica anche una creatura "eroe" a piena definizione sull'iPhone.

**Rischio dichiarato**: modelli da RPG sono difficili da ottenere solo con script Python in Blender, come in Orbita.
Nella fase 2 si prova una creatura eroe; se la qualità non basta, servirà un'altra fonte per i modelli base (da
decidere con Leo).

## 5. Tavolozza (dalle immagini di riferimento)
Colori misurati dalle tre immagini (raggruppamento automatico dei pixel, 2026-12-15); oro e acqua scelti a occhio,
perché nelle immagini sono piccoli dettagli luminosi. Nomi dei token da usare uguali in Figma e nel CSS *(proposta)*.

| Token | Valore | Dove si vede nei riferimenti | Uso |
|---|---|---|---|
| `--c-notte` | #2a1840 | Cielo stellato più scuro (scurito per il contrasto del testo) | Fondo dell'interfaccia |
| `--c-cielo` | #5a3a6a | Cielo viola e ombre | Cielo, ombre |
| `--c-cristallo` | #795fb0 | Cristalli e castelli | Cristalli, mondo |
| `--c-lavanda` | #a69eda | Nebbie, lontananza | Atmosfera, testo secondario |
| `--c-magenta` | #c848b9 | Criniere, fiori, luci dei cannoni | Accento forte, colpi |
| `--c-rosa` | #e693d7 | Pony, piume, cielo d'alba | Famiglia, interfaccia |
| `--c-perla` | #f2dae2 | Piume bianche, pelo | Testo principale, luci |
| `--c-alba` | #f1bc9b | Luce calda dell'orizzonte | Luce, riflessi caldi |
| `--c-oro` | #e8b04a | Corni, finimenti, gioielli | Corni, bordi preziosi, punteggi |
| `--c-acqua` | #8fe3e6 | Scaglie iridescenti, criniere | Iridescenze, energia |
| `--c-terra` | #462622 | Rocce, terreno | Suolo |
| `--c-guardia` | #6b6f7a | — (dal concept: grigie e desaturate) | Guardie |
| `--c-guardia-scura` | #3c4048 | — | Divise, mezzi delle guardie |

I token del prototipo v1 (`--c-neon-pink`, `--c-neon-cyan`, `--c-neon-lime`) sono superati da questa tavolozza: il
lime non c'è nei riferimenti.

## 6. Contrasto fra i due eserciti
| | Famiglia DinoCorn | Guardie |
|---|---|---|
| Colori | Rosa, magenta, perla, oro, acqua, cristallo | Grigi desaturati |
| Luce | Emettono luce: occhi, corni, cristalli, glitter | Non emettono luce |
| Forme | Tonde, piumate, cristalli, finimenti d'oro | Squadrate, rigide, caschi e scudi |
| Movimento | Saltellano, ballano, volano morbide | Marciano in riga |
La conversione è una **trasformazione completa** (decisa da Leo): un'esplosione di glitter e la guardia grigia diventa
drag queen, ragazzo con harness o hippie, senza traccia della divisa.

## 7. Interfaccia
- Testo vero in HTML sopra il 3D, leggibile sul telefono; contrasto almeno AA (`accessibility-review`).
- Pannelli scuri (`--c-notte`) con bordi d'oro sottili, come i finimenti delle creature *(proposta)*.
- Componenti disegnati in Figma, collegati al codice con Code Connect.

## 8. Creatura eroe: DinoCorn alato
Prima scheda da più lati, fatta da Leo con Midjourney il 2026-12-15: `riferimenti/eroe-dinocorn-alato-scheda.png`.
Corpo da sauropode con testa da unicorno, corno a spirale d'oro, criniera arcobaleno, scaglie pastello iridescenti,
cristalli sulla schiena, finimenti d'oro con gemme, ali di piume (chiuse di lato, aperte da dietro). Rispetta le regole
"mai draghi". Catena verso il 3D in `../tecnica/ARCHITETTURA.md`.

Prima versione 3D (2026-12-15), fatta solo con lo script `3dmodels/eroe/dinocorn_alato.py`: circa 23.500 triangoli
(7.000 nella versione lontana), macchie pastello morbide, occhi grandi e gentili, ali di piume che si piegano lungo il
fianco a riposo e battono in volo. Più semplice della scheda: muso, criniera e piume sono a grandi forme.

## 9. Originalità
Design nostri: i piccoli unicorni colorati non devono somigliare a personaggi di franchise esistenti (dal concept).
