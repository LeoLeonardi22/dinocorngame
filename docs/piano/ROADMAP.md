# Roadmap — le fasi di DinoCorn

Deciso il 2026-12-15: si pianifica prima di produrre. Sei fasi; si passa alla successiva solo quando il **cancello**
è superato sul telefono. Niente date finché la prova tecnica non ha scelto il motore. Il piano completo, con il
confronto dei motori, è nel Claude Doc "DinoCorn: piano di produzione multipiattaforma".

| # | Fase | Cosa si fa | Cancello | Stato |
|---|---|---|---|---|
| 1 | **Fondamenta** | Documenti, decisioni, agenti, bibbia artistica (bozza), prima libreria Figma | Un agente che parte freddo capisce il progetto leggendo solo `docs/` | ✅ |
| 2 | **Prova tecnica degli eserciti** | Una scena senza gioco: un esercito che cresce a comando finché il telefono cede; sincronizzazione fra due browser; confronto ridotto in Godot | Le soglie di `tecnica/PRESTAZIONI.md` reggono sull'iPhone con un esercito grande; 6 giocatori sincronizzati. Qui si sceglie il motore | ▶ quasi fatta: eserciti e rete superati, motore scelto (web); manca la creatura eroe |
| 3 | **Fetta verticale del livello 1** | 2 dinosauri e 2 unicorni contro 4 guardie, dall'inizio alla fine: muoversi, sparare, convertire, il sound system che si accende, HUD da Figma, sala d'attesa, gioco in due | Un amico la gioca sul telefono senza spiegazioni e capisce cosa fare | ○ |
| 4 | **Scala ed eserciti generativi** | Generatore dei livelli, eserciti che crescono, livelli di dettaglio, scudi e mezzi, cambio di creatura, volo del DinoCorn alato | Un livello alto regge le soglie sul telefono; l'arena di prova copre ogni tipo di creatura | ○ |
| 5 | **Multipiattaforma** | App web installabile, poi Capacitor (iOS, Android) e Tauri (desktop); tocco, tastiera e mouse, gamepad | La stessa build gira su browser, iPhone e Mac, con i comandi giusti per ognuno | ○ |
| 6 | **Beta e lancio** | Giri di prova con amici, questionari, correzioni | Lo decide Leo | ○ |

Stati: ▶ in corso · ○ in fila · ✅ fatta.
