import Peer, { type DataConnection } from 'peerjs';

/**
 * Jam Sync — peer-to-peer room so 2–5 phones play the same song at the same second.
 * PeerJS's public signalling server is free and needs no key; audio never leaves
 * the device (each phone streams its own YouTube audio).
 */
export type JamState = {
  trackId: string;
  title: string;
  artist: string;
  duration: number;
  position: number;
  playing: boolean;
  presetId: string;
  sentAt: number;
};

export type JamEvents = {
  onState?: (s: JamState) => void;
  onPeers?: (n: number) => void;
  onStatus?: (status: string) => void;
  onError?: (msg: string) => void;
};

const roomId = (code: string) => `ankitwave09d-${code.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}`;

export class Jam {
  private peer: Peer | null = null;
  private conns: DataConnection[] = [];
  private timer = 0;
  role: 'host' | 'guest' | null = null;
  code = '';
  events: JamEvents = {};

  private emitPeers() {
    this.events.onPeers?.(this.conns.filter((c) => c.open).length);
  }

  host(code: string): Promise<void> {
    this.leave();
    this.code = code;
    this.role = 'host';
    return new Promise((resolve, reject) => {
      this.peer = new Peer(roomId(code), { debug: 0 });
      this.peer.on('open', () => {
        this.events.onStatus?.('Hosting');
        resolve();
      });
      this.peer.on('error', (err: any) => {
        if (err?.type === 'unavailable-id') {
          this.events.onError?.('Yeh code already chal raha hai — doosra code chuno.');
        } else {
          this.events.onError?.(err?.message ?? 'Peer error');
        }
        reject(err);
      });
      this.peer.on('connection', (conn) => {
        this.conns.push(conn);
        conn.on('open', () => {
          this.emitPeers();
          this.events.onStatus?.('Guest joined');
        });
        conn.on('data', (data: any) => {
          if (data?.type === 'hello') this.events.onStatus?.('Guest joined');
        });
        conn.on('close', () => {
          this.conns = this.conns.filter((c) => c !== conn);
          this.emitPeers();
        });
      });
    });
  }

  join(code: string): Promise<void> {
    this.leave();
    this.code = code;
    this.role = 'guest';
    return new Promise((resolve, reject) => {
      this.peer = new Peer({ debug: 0 });
      this.peer.on('open', () => {
        const conn = this.peer!.connect(roomId(code), { reliable: true });
        this.conns.push(conn);
        conn.on('open', () => {
          conn.send({ type: 'hello' });
          this.emitPeers();
          this.events.onStatus?.('Connected');
          resolve();
        });
        conn.on('data', (data: any) => {
          if (data?.type === 'state') this.events.onState?.(data.state as JamState);
        });
        conn.on('close', () => {
          this.conns = this.conns.filter((c) => c !== conn);
          this.emitPeers();
          this.events.onStatus?.('Host left');
        });
      });
      this.peer.on('error', (err: any) => {
        this.events.onError?.(err?.type === 'peer-unavailable' ? 'Is code ka koi host nahi mila.' : err?.message ?? 'Peer error');
        reject(err);
      });
    });
  }

  /** Host only: send the current playback state to every guest. */
  broadcast(state: JamState) {
    if (this.role !== 'host') return;
    const payload = { type: 'state', state };
    this.conns.forEach((c) => {
      if (c.open) {
        try {
          c.send(payload);
        } catch {
          /* connection dropped */
        }
      }
    });
  }

  /** Host only: keep broadcasting on an interval (drift correction). */
  startSync(getState: () => JamState | null, ms = 4000) {
    this.stopSync();
    this.timer = window.setInterval(() => {
      const s = getState();
      if (s) this.broadcast(s);
    }, ms);
  }

  stopSync() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
  }

  leave() {
    this.stopSync();
    this.conns.forEach((c) => {
      try {
        c.close();
      } catch {
        /* noop */
      }
    });
    this.conns = [];
    try {
      this.peer?.destroy();
    } catch {
      /* noop */
    }
    this.peer = null;
    this.role = null;
  }
}

let seq = 0;
export function newCode(): string {
  const words = ['neon', 'orbit', 'bass', 'wave', 'echo', 'laser', 'lofi', 'fast'];
  const w = words[Math.floor(Math.random() * words.length)];
  seq = (seq + 1) % 1000;
  return `${w}${Math.floor(100 + Math.random() * 900)}`;
}
