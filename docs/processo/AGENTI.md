# Agenti del progetto: chi fa cosa

Il coordinatore (la sessione principale con Leo) assegna i compiti, raccoglie i risultati e porta le scelte a Leo.
Gli agenti partono "freddi": leggono `CLAUDE.md` e `docs/`. Le definizioni sono in `.claude/agents/`.

| Agente | Quando | Scrive in | Non fa |
|---|---|---|---|
| **delivery-manager** | A fine giro: allinea backlog, dev plan, roadmap, decisioni con i commit | `docs/piano/`, `docs/design/DECISIONS.md` e `DECISIONI_ATTIVE.md`, indici | Toccare codice; decidere |
| **sviluppo** | Scrivere il gioco: nucleo, eserciti, creature, livelli, rete | `src/`, `tests/`, righe in DECISIONS | Decidere il design; commit su main |
| **prestazioni** | Misurare fps, memoria, creature a schermo; proporre tagli e tecniche | `docs/tecnica/PRESTAZIONI.md`, test di misura | Cambiare il design per far tornare i numeri |
| **creature-mondi** | Creature, guardie, mezzi, sound system, deserti e montagne: da script Blender a GLB | `tools/models/`, `3dmodels/`, `assets/` | Decidere lo stile |
| **ux-ui** | Interfaccia da Figma a HTML/CSS: HUD, menu, sala d'attesa, scelta creatura; accessibilità | `src/ui/`, CSS, token | Decidere il design senza Leo |
| **direzione-artistica** | Bibbia artistica, tavolozza, coerenza visiva | `docs/design/ART_BIBLE.md` | Approvare da sola: lo stile lo decide Leo |
| **audio** | Musica a strati che cresce col sound system, suoni dei laser pacifici | `src/audio/`, `assets/audio/`, `docs/design/AUDIO.md` | Giudicare un suono (non può ascoltare) |
| **test** | Suite Playwright, arena di prova, regressioni, coerenza con i documenti | `tests/out/`, rapporti | Modificare `src/` |
| **usertest** | Prove con amici, questionari, analisi dei feedback | `docs/feedback/` | Modificare il gioco |
| **narrativa** | Appunti di mondo, nomi, la famiglia dal futuro | `docs/design/NARRATIVA.md` | Fissare il canone |

Ripresi da Orbita: delivery-manager, sviluppo, audio, test, usertest, narrativa (ridotta), creature-mondi (da
"ambienti"). Nuovi: prestazioni, ux-ui, direzione-artistica (in Orbita era rimandata).
