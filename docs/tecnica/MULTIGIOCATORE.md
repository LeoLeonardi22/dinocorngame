# Multigiocatore

Deciso da Leo il 2026-12-15: **cooperativo**, da 1 a 6 giocatori, tutti DinoCorn; le guardie le guida il gioco.
Si può sempre giocare da soli.

## Come si entra in partita
1. Il giocatore che guida (l'host) apre la partita e manda un link agli amici.
2. Gli amici aprono il link entro un tempo limite e scelgono la creatura nella sala d'attesa.
3. Allo scadere del tempo, o quando l'host decide, la sfida parte con chi c'è.

## Prova di rete (2026-12-15)
La pagina della prova eserciti ha il bottone **"Invita amici"**: l'host crea un link, fino a 5 ospiti lo aprono e
vedono la stessa battaglia. Il collegamento è WebRTC diretto fra i browser (libreria PeerJS); il server pubblico
gratuito di PeerJS serve solo a farli incontrare.

Due modi a confronto (test automatico in due schede, 4.000 guardie, 1 ospite, 10 aggiornamenti al secondo):
| Modo | Cosa spedisce l'host | Dati in uscita |
|---|---|---|
| **Simulazione condivisa** | Solo tempo di marcia e numero di guardie: ogni browser calcola le posizioni da sé | 0,2 kB/s |
| **Stato completo** | Anche la posizione di ogni guardia, in 4 byte | 157 kB/s |
Con 40.000 guardie e 5 ospiti lo stato completo sarebbe circa 8 MB/s in uscita dal telefono dell'host: impossibile.
**Proposta**: simulazione condivisa per gli eserciti (regole deterministiche, uguali in ogni browser), e si spediscono
solo gli eventi (un colpo, una conversione, chi controlla quale creatura). Da confermare con la prova su più telefoni.

**Prova vera di Leo (2026-12-15)**: 3 giocatori su 6, collegati con WebRTC, simulazione condivisa durante la prova
automatica dell'host: 0,4 kB/s in uscita dall'host, 21 ms di ritardo. Funziona; resta da provare con 6 giocatori e
fuori dalla stessa wifi.

Rischio noto: senza un server TURN alcune reti (certi operatori mobili) non riescono a collegare due telefoni
direttamente. Prima prova sulla stessa wifi.

## Livello 1 in rete (2026-12-15)
Fatto in `app/src/rete/sala.ts`, pagina `livello-1/`. Test: `app/tests/livello-1-rete.test.mjs` (due schede).
- **All'inizio si sceglie il nome**; sopra la creatura di ogni giocatore c'è un puntatore con il nome (oro per te,
  azzurro per gli amici). Richiesta di Leo.
- **Sala d'attesa**: "Gioca con gli amici" apre la partita e dà un link da condividere. 60 secondi per entrare e
  scegliere la creatura; chi ha aperto può far partire prima con "Si parte". Chi non sceglie riceve una creatura a turno.
- **Chi arriva a partita iniziata** aspetta la prossima ("Di nuovo insieme").
- **Più di 4 giocatori**: la famiglia ha almeno 4 creature, ogni giocatore oltre il quarto ne aggiunge una, e le
  guardie sono tante quante la famiglia.
- **Se chi ha aperto esce**, la partita finisce per tutti (battito: un ping al secondo, 5 secondi di silenzio).
- **Come viaggiano i dati**: qui gli eserciti sono piccoli, quindi l'host fa girare il gioco e spedisce lo stato intero
  15 volte al secondo (circa 10 kB/s per amico); gli amici mandano solo i comandi (20 al secondo) e vedono le figure
  scivolare fra un aggiornamento e l'altro. Per gli eserciti grandi (fase 4) resta la simulazione condivisa.

## Proposta tecnica di partenza
- L'host simula la battaglia nel suo browser; gli altri si collegano con WebRTC.
- Lo stato degli eserciti viaggia a gruppi (squadre, posizioni, conversioni), non creatura per creatura; ogni browser
  anima le creature in locale.
- Nessun server di gioco a pagamento: solo un piccolo servizio gratuito per far incontrare i giocatori.

## Rischio
Eserciti enormi e rete insieme sono la parte più difficile del progetto. Ripiego: multigiocatore solo fino a una certa
dimensione degli eserciti, o gruppi più piccoli.

## Da decidere (fase 3)
- [ ] Quanto dura il tempo limite della sala d'attesa.
- [ ] Chi arriva tardi può entrare a partita iniziata?
- [ ] Cosa succede se l'host chiude il browser.
