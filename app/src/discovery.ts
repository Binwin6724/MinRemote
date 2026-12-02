import * as Network from 'expo-network';
import { probe } from './connection';

export const DEFAULT_PORT = 8765;
export type Found = { host: string; port: number; name: string };

/** Scans the phone's /24 Wi-Fi subnet for MinRemote servers. */
export async function scanNetwork(
  onFound: (f: Found) => void,
  onProgress?: (done: number, total: number) => void,
  port = DEFAULT_PORT,
): Promise<{ ok: boolean; reason?: string }> {
  const ip = await Network.getIpAddressAsync().catch(() => '0.0.0.0');
  const parts = ip.split('.');
  if (parts.length !== 4 || ip === '0.0.0.0') {
    return { ok: false, reason: 'Could not read this phone’s Wi-Fi address. Are you on Wi-Fi?' };
  }
  const prefix = parts.slice(0, 3).join('.');
  const hosts = Array.from({ length: 254 }, (_, i) => `${prefix}.${i + 1}`).filter((h) => h !== ip);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < hosts.length) {
      const host = hosts[next++];
      const info = await probe(host, port, 1200);
      if (info) onFound({ host, port, name: info.name });
      onProgress?.(++done, hosts.length);
    }
  };
  await Promise.all(Array.from({ length: 32 }, worker));
  return { ok: true };
}

/** Parses the QR / deep link printed by the server: minremote://connect?host=..&port=..&pin=..&name=.. */
export function parsePairingLink(data: string): { host: string; port: number; pin: string; name: string } | null {
  const m = data.match(/^minremote:\/\/connect\?(.*)$/i);
  if (!m) return null;
  const q: Record<string, string> = {};
  for (const pair of m[1].split('&')) {
    const [k, v = ''] = pair.split('=');
    q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
  }
  if (!q.host || !q.pin) return null;
  return { host: q.host, port: Number(q.port) || DEFAULT_PORT, pin: q.pin, name: q.name || q.host };
}
