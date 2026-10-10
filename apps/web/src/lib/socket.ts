import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@messenger/shared';

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** One socket per tab, same origin (cookies authenticate the handshake). */
export const socket: ChatSocket = io({
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  withCredentials: true,
  autoConnect: false,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10_000,
});

type AckResult<T> = { ok: true; data?: T; message?: unknown } | { ok: false; error: string; code?: string };

/** Emits with an acknowledgement and a timeout; rejects on `{ ok: false }`. */
export function emitWithAck<T = unknown>(event: keyof ClientToServerEvents, payload: unknown, timeoutMs = 10_000): Promise<T> {
  return new Promise((resolve, reject) => {
    (socket.timeout(timeoutMs) as unknown as {
      emit: (e: string, p: unknown, cb: (err: Error | null, res: AckResult<T>) => void) => void;
    }).emit(event, payload, (err, res) => {
      if (err) return reject(Object.assign(new Error('Request timed out'), { code: 'TIMEOUT' }));
      if (!res?.ok) return reject(Object.assign(new Error(res?.error ?? 'Failed'), { code: res?.code }));
      resolve((res.data ?? (res as { message?: T }).message) as T);
    });
  });
}
