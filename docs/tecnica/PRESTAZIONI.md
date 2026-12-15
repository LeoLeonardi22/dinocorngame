# Prestazioni

## Soglie (riprese da Orbita, 2026-12-15)
- Almeno 30 fotogrammi al secondo nel 95% dei fotogrammi sull'iPhone di Leo; 60 come obiettivo.
- Un livello carica in meno di 3 secondi.
- Memoria stabile dopo 10 partite di fila.
- In più, per DinoCorn: il numero di creature a schermo, sempre visibile nella modalità di prova.

## Come si misura
- **La prova tecnica degli eserciti** (dal 2026-12-15): https://leoleonardi22.github.io/dinocorngame/prova-eserciti/
  Si apre in Safari sull'iPhone o nel browser del Mac e si preme "Prova automatica": la scena sale di gradino in
  gradino (250, 500, 1.000... fino a 40.000 guardie, più un quarto di famiglia) e si ferma al primo gradino che non
  regge. Il risultato compare nel pannello. Telefono fermo, non in risparmio energetico, schermo acceso.
- Parametri nell'indirizzo: `?n=2000` guardie di partenza, `&auto=1` prova automatica subito, `&orbita=0` telecamera ferma.
- Sul Mac, per capire dove va il tempo: lo strumento Prestazioni del browser.
- I numeri del test automatico in Chromium senza scheda grafica (software) non contano: servono solo a vedere che la scena parte.

## Tecniche previste
Instancing (una chiamata di disegno per molte copie), animazioni calcolate sulla GPU, livelli di dettaglio (lontano
una sagoma), comportamento di gruppo a campi di flusso.

## Misure
| Data | Dispositivo | Scena | Creature | fps (95%) | Note |
|---|---|---|---|---|---|
| 2026-12-15 | iPhone di Leo, Safari, in carica | Prova automatica, versione 1 | 50.001 (40.000 guardie) | 97% sopra 30; 37 fps medi | WebGPU. Ha retto anche l'ultimo gradino: il limite vero non è ancora trovato. Modelli semplicissimi, nessuna logica di gioco né rete |
