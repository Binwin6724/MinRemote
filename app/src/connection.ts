import { Platform } from 'react-native';
import type { Computer } from './storage';

export type Status = 'connecting' | 'connected' | 'bad_pin' | 'offline';
export type ServerMsg = { t: string; [k: string]: any };
type Listener = (m: ServerMsg) => void;

/**
 * One WebSocket link to a MinRemote server, with PIN auth and automatic reconnect.
 * Mouse moves are coalesced so a fast finger never floods the socket.
 */
export class Connection {
  status: Status = 'connecting';
  serverName = '';
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<(s: Status) => void>();
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private pendX = 0;
  private pendY = 0;
  private flushScheduled = false;

  constructor(private pc: Computer) {
    this.open();
  }

  private setStatus(s: Status) {
    this.status = s;
    this.statusListeners.forEach((l) => l(s));
  }

  private open() {
    if (this.closed) return;
    this.setStatus('connecting');
    const ws = new WebSocket(`ws://${this.pc.host}:${this.pc.port}`);
    this.ws = ws;
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === 'hello') {
        ws.send(JSON.stringify({ t: 'auth', pin: this.pc.pin, device: `${Platform.OS} phone` }));
      } else if (m.t === 'auth_ok') {
        this.retry = 0;
        this.serverName = m.name;
        this.setStatus('connected');
      } else if (m.t === 'auth_fail') {
        this.closed = true; // retrying with the same wrong PIN is pointless
        this.setStatus('bad_pin');
        ws.close();
      }
      this.listeners.forEach((l) => l(m));
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.closed) return;
      this.setStatus('offline');
      const delay = Math.min(5000, 500 * 2 ** this.retry++);
      this.retryTimer = setTimeout(() => this.open(), delay);
    };
    ws.onerror = () => {
      /* onclose follows and handles reconnecting */
    };
  }

  reconnectNow() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retry = 0;
    this.closed = false;
    this.ws?.close();
    this.ws = null;
    this.open();
  }

  close() {
    this.closed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.ws?.close();
    this.ws = null;
  }

  onMessage(l: Listener) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }

  onStatus(l: (s: Status) => void) {
    this.statusListeners.add(l);
    return () => void this.statusListeners.delete(l);
  }

  send(msg: ServerMsg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.status === 'connected') {
      this.ws.send(JSON.stringify(msg));
    }
  }

  /** Queues a relative pointer move; sent at most once per frame. */
  move(dx: number, dy: number) {
    this.pendX += dx;
    this.pendY += dy;
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    requestAnimationFrame(() => {
      this.flushScheduled = false;
      if (this.pendX || this.pendY) {
        this.send({ t: 'move', dx: round2(this.pendX), dy: round2(this.pendY) });
      }
      this.pendX = this.pendY = 0;
    });
  }

  key(k: string, mods: string[] = []) {
    this.send({ t: 'key', k, mods });
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Asks a host whether a MinRemote server is listening there. */
export async function probe(host: string, port: number, timeoutMs = 1500): Promise<{ name: string } | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://${host}:${port}/info`, { signal: ctl.signal });
    const j = await res.json();
    return j && j.app === 'minremote' ? { name: String(j.name || host) } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
