// Trasporto: come i browser si parlano. Il resto del gioco vede solo questa interfaccia,
// così si può cambiare il "tubo" (WebRTC fra telefoni, canale locale nei test) senza toccare la logica.

import Peer, { type DataConnection } from 'peerjs';
import { serverPonte } from './ponte';

export interface Collegamento {
  id: string;
  invia(dati: ArrayBuffer): void;
}

export interface Trasporto {
  /** Il codice da mettere nel link di invito (solo per l'host). */
  readonly codice: string;
  onCollegato: (c: Collegamento) => void;
  onScollegato: (id: string) => void;
  onMessaggio: (da: string, dati: ArrayBuffer) => void;
  /** qualcosa è andato storto dopo l'apertura (es. la partita non esiste più, rete che blocca) */
  onErrore?: (tipo: string) => void;
  chiudi(): void;
}

/** Massimo di ospiti oltre all'host: 6 giocatori in tutto (decisione di Leo, 2026-12-15). */
export const MAX_OSPITI = 5;

/**
 * WebRTC con PeerJS: i browser si collegano direttamente fra loro.
 * Il server pubblico gratuito di PeerJS serve solo a farli incontrare (si scambiano l'indirizzo), poi i dati non passano da lì.
 * Senza un server "TURN" alcune reti (certi operatori mobili) non riescono a collegarsi direttamente: per loro c'è il
 * ponte di `ponte.ts`, quando è configurato.
 */
export async function trasportoPeer(unisciti?: string): Promise<Trasporto> {
  const peer = new Peer({ config: { iceServers: await serverPonte() } });
  const codice = await new Promise<string>((ok, ko) => {
    peer.on('open', ok);
    peer.on('error', ko);
  });
  const t: Trasporto = {
    codice,
    onCollegato: () => {},
    onScollegato: () => {},
    onMessaggio: () => {},
    chiudi: () => peer.destroy(),
  };
  peer.on('error', (e: { type?: string }) => t.onErrore?.(e.type ?? 'errore'));
  const aggancia = (conn: DataConnection) => {
    conn.on('open', () => t.onCollegato({ id: conn.peer, invia: (d) => conn.send(d) }));
    conn.on('data', (d) => {
      if (d instanceof ArrayBuffer) t.onMessaggio(conn.peer, d);
      else if (ArrayBuffer.isView(d)) t.onMessaggio(conn.peer, d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer);
    });
    conn.on('close', () => t.onScollegato(conn.peer));
  };
  if (unisciti) {
    aggancia(peer.connect(unisciti, { reliable: true, serialization: 'binary' }));
  } else {
    let ospiti = 0;
    peer.on('connection', (conn) => {
      if (ospiti >= MAX_OSPITI) {
        conn.close();
        return;
      }
      ospiti++;
      conn.on('close', () => ospiti--);
      aggancia(conn);
    });
  }
  return t;
}

/**
 * Trasporto locale con BroadcastChannel: due schede dello stesso browser.
 * Serve ai test automatici, che non possono raggiungere il server di PeerJS.
 */
export function trasportoLocale(stanza: string, unisciti?: string): Trasporto {
  const io = unisciti ? `ospite-${Math.random().toString(36).slice(2, 8)}` : stanza;
  const ch = new BroadcastChannel(`dinocorn-${stanza}`);
  const t: Trasporto = {
    codice: stanza,
    onCollegato: () => {},
    onScollegato: () => {},
    onMessaggio: () => {},
    chiudi: () => ch.close(),
  };
  const collegati = new Set<string>();
  const collega = (id: string) => {
    if (collegati.has(id)) return;
    collegati.add(id);
    t.onCollegato({ id, invia: (dati) => ch.postMessage({ da: io, a: id, dati }) });
  };
  ch.onmessage = (e: MessageEvent<{ da: string; a: string; dati?: ArrayBuffer; ciao?: boolean }>) => {
    const m = e.data;
    if (m.a !== io) return;
    if (m.ciao) {
      collega(m.da);
      if (!unisciti) ch.postMessage({ da: io, a: m.da, ciao: true });
      return;
    }
    if (m.dati) t.onMessaggio(m.da, m.dati);
  };
  if (unisciti) setTimeout(() => ch.postMessage({ da: io, a: stanza, ciao: true }), 50);
  return t;
}
