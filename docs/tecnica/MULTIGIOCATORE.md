# Multigiocatore

Deciso da Leo il 2026-12-15: **cooperativo**, da 1 a 6 giocatori, tutti DinoCorn; le guardie le guida il gioco.
Si può sempre giocare da soli.

## Come si entra in partita
1. Il giocatore che guida (l'host) apre la partita e manda un link agli amici.
2. Gli amici aprono il link entro un tempo limite e scelgono la creatura nella sala d'attesa.
3. Allo scadere del tempo, o quando l'host decide, la sfida parte con chi c'è.

## Proposta tecnica (da validare nella fase 2)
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
