# Game design di DinoCorn

Come funziona il gioco oggi. Le regole marcate *(ipotesi)* sono proposte di Claude non ancora confermate da Leo.
Il concept completo, con le immagini di riferimento: https://claude.ai/artifact/5uaaJhYLgmqpdqHszn68aU

## Il mondo
- I **DinoCorn** sono una grande famiglia allargata venuta dal futuro: una comunità queer e pacifista che ama
  psytrance, dubstep e future electro. Montano **sound system** in deserti e montagne.
- Le **Guardie** sono un esercito tipo polizia, con caschi e manganelli, che arriva a smontare la festa.
- **Nessuno muore.** I DinoCorn usano laser e armi pacifiche che **convertono** le guardie: diventano drag queen,
  ragazzi con harness, hippie, e si uniscono alla festa. Guardie e mezzi convertiti fanno crescere festa e sound system.

## La famiglia (tipologie, mai un numero fisso di personaggi)
- **Dinosauri** e altri rettili preistorici.
- **Unicorni** e derivati: pegasi, mini pony.
- **DinoCorn veri e propri**: gli ibridi, "la manifestazione più alta dell'amore dell'universo".

## Due eserciti che crescono
- Livello 1: 2 dinosauri e 2 unicorni contro 4 guardie.
- A ogni livello crescono entrambi gli eserciti; i convertiti restano nella famiglia. Fino al livello 20 e oltre,
  in modo generativo e quasi infinito: battaglie campali come nei film fantasy.
- Il giocatore sceglie una creatura all'inizio e resta quella; le altre le guida il gioco (Leo, 2026-12-15).
- Regole del prototipo *(ipotesi)*: guardie al livello n = 4 × 1,35^(n−1); un DinoCorn alato ogni 3 livelli; scudi
  dal livello 3, camionette dal 5.

## Visuale e progressione
- 3D vero, prima persona o terza persona da dietro.
- Dal piccolo dino o pony che saltella e spara stelline dagli occhi, al DinoCorn alato che vola e spara raggi
  arcobaleno su eserciti giganteschi.

## Multigiocatore
- Cooperativo, da 1 a 6 giocatori: tutti DinoCorn, le guardie le guida il gioco. Dettagli in `../tecnica/MULTIGIOCATORE.md`.

## Ancora aperto
- Pubblico e classificazione d'età (PEGI).
- Il sound system si difende (deciso); resta aperto se più avanti si sposta o si potenzia.

## Il livello 1 (pacchetto 1, 2026-12-15)
- Si sceglie fra **piccolo dino** (spara bolle) e **pony unicorno** (spara stelline); un anello d'oro a terra dice "sei tu".
- Le 4 guardie arrivano a coppie da due lati e marciano sul sound system; vicino alle casse lo smontano: la barra
  "Festa" scende. Ogni colpo riempie la barra rosa sopra la guardia; piena, la guardia si trasforma (drag queen,
  ragazzo con harness, hippie) e va a ballare. Il sound system si accende di più a ogni conversione.
- Le creature guidate dal gioco aiutano ma da sole non bastano: senza il giocatore la festa si perde.
- Numeri di taratura in `app/src/nucleo/livello.ts` (`REGOLE`) *(ipotesi da provare)*: 5 colpi per convertire, guardie a
  36 m, circa 20 secondi prima che arrivino.
- Comandi (Leo, dopo la prima prova): un solo comando. Tenendo premuto e trascinando (telefono) o tenendo premuti
  WASD (computer) si corre e intanto si spara dritto davanti. Niente mira assistita: si mira girando la creatura.
- Guida da dietro (Leo): la telecamera segue sempre la creatura alle spalle. Levetta su = avanti, destra/sinistra =
  gira e avanza, giù = indietreggia continuando a sparare avanti.
