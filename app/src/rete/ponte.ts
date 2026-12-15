// Il "ponte" (server TURN) per chi non riesce a collegarsi direttamente, per esempio da certe reti mobili.
// Decisione di Leo (2026-12-15): Open Relay di Metered, piano gratuito (500 MB al mese; niente ricariche a pagamento).
// I dati passano dal ponte solo quando il collegamento diretto non riesce; altrimenti i telefoni si parlano da soli.
//
// Le credenziali sono dell'account di Leo e stanno nella pagina: con WebRTC nel browser non c'è altro modo, ed è
// l'uso previsto da Metered. Se finisce il traffico del mese, chi non si collega vede il messaggio della sala.

const UTENTE = '7c8fc27c22f11012a4941690';
const PAROLA = 'MoAtimQj8NFmjp4W';

const ponte = (urls: string): RTCIceServer => ({ urls, username: UTENTE, credential: PAROLA });

/** I server da dare a WebRTC: prima il collegamento diretto (STUN), poi il ponte su più porte (alcune reti ne chiudono qualcuna). */
export function serverPonte(): RTCIceServer[] {
  return [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'stun:stun.l.google.com:19302' },
    ponte('turn:global.relay.metered.ca:80'),
    ponte('turn:global.relay.metered.ca:80?transport=tcp'),
    ponte('turn:global.relay.metered.ca:443'),
    ponte('turns:global.relay.metered.ca:443?transport=tcp'),
  ];
}
