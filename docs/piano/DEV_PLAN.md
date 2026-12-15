# Dev plan — cosa è stato fatto

Un pezzo per riga, con lo stato e il commit. Si aggiunge in fondo.

| Data | Pezzo | Cosa | Stato | Commit |
|---|---|---|---|---|
| 2026-12-15 | Prototipo v1 | Three.js senza build: piccolo dino, pony unicorno, DinoCorn alato; guardie, scudi, camionette; conversione in drag queen, ragazzi con harness, hippie; sound system e musica psytrance generata; livelli generativi | ✅ | 66063b7 |
| 2026-12-15 | Fondamenta: documenti e agenti | `CLAUDE.md`, `docs/` (piano, design, tecnica, feedback, processo), agenti in `.claude/agents/`, `.gitattributes` per LFS | ✅ | 6d18a96, a99b675, 5292288 |
| 2026-12-15 | Prova tecnica degli eserciti, pezzo 1 | Progetto `app/` (TypeScript, Vite, Three.js r187 con WebGPU e ripiego WebGL 2); nucleo degli eserciti senza dipendenze; guardie e famiglia con instancing, 1.500 scintille, eroe provvisoria; pannello con creature, fps, quota sopra 30 fps, motore; prova automatica a gradini; test Playwright su computer e iPhone simulato | ✅ | 9be447f |
| 2026-12-15 | Prova tecnica, pezzo 2: rete | Marcia delle guardie deterministica (posizione = partenza + tempo); trasporto WebRTC con PeerJS e trasporto locale per i test; host fino a 5 ospiti; modi "simulazione condivisa" e "stato completo"; pannello con giocatori, dati al secondo, ritardo; test Playwright in due schede. Motore web confermato da Leo | ▶ in revisione | — |
