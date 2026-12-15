// Il "ponte" (server TURN) per chi non riesce a collegarsi direttamente, per esempio da certe reti mobili.
// Decisione di Leo (2026-12-15): Open Relay di Metered, piano gratuito (20 GB al mese). I dati passano dal ponte solo
// quando il collegamento diretto non riesce; altrimenti i telefoni si parlano da soli come prima.
//
// Per attivarlo servono due cose dal pannello di Metered (account di Leo): il nome dell'app e la chiave API.
// La chiave sta nella pagina: è il modo previsto da Metered per le app senza server, e il piano è gratuito.

const APP = ''; // es. 'dinocorn' per dinocorn.metered.live
const CHIAVE = '';

const STUN: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

/** I server da dare a WebRTC: STUN sempre, più il ponte se è configurato e risponde entro 4 secondi. */
export async function serverPonte(): Promise<RTCIceServer[]> {
  if (!APP || !CHIAVE) return STUN;
  try {
    const ferma = new AbortController();
    const t = setTimeout(() => ferma.abort(), 4000);
    const r = await fetch(`https://${APP}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(CHIAVE)}`, { signal: ferma.signal });
    clearTimeout(t);
    if (!r.ok) return STUN;
    return [...STUN, ...((await r.json()) as RTCIceServer[])];
  } catch {
    return STUN; // senza ponte si prova lo stesso il collegamento diretto
  }
}
