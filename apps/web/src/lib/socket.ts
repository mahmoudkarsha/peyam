import { io, type Socket } from 'socket.io-client';
import { CALL_PROTOCOL_VERSION, type ClientToServerEvents, type ServerToClientEvents } from '@messenger/shared';

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** One socket per tab, same origin (cookies authenticate the handshake). */
export const socket: ChatSocket = io({
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  withCredentials: true,
  autoConnect: false,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10_000,
  // Tells the server this client speaks SFU calls and P2P screen sharing.
  auth: { callProtocol: CALL_PROTOCOL_VERSION },
});

type AckResult<T> =
  | { ok: true; data?: T; message?: unknown }
  | { ok: false; error: string; code?: string; data?: unknown; callId?: string };

/** Rejection of emitWithAck: `code` from the ack, `data` when the server attached details (e.g. an existing callId). */
export type AckError = Error & { code?: string; data?: unknown };

/** Emits with an acknowledgement and a timeout; rejects on `{ ok: false }`. */
export function emitWithAck<T = unknown>(event: keyof ClientToServerEvents, payload: unknown, timeoutMs = 10_000): Promise<T> {
  return new Promise((resolve, reject) => {
    (socket.timeout(timeoutMs) as unknown as {
      emit: (e: string, p: unknown, cb: (err: Error | null, res: AckResult<T>) => void) => void;
    }).emit(event, payload, (err, res) => {
      if (err) return reject(Object.assign(new Error('Request timed out'), { code: 'TIMEOUT' }));
      if (!res?.ok) {
        // Extra details ride in `data` or at the top level (e.g. CALL_IN_PROGRESS carries `callId`).
        const data = res?.data ?? (res?.callId ? { callId: res.callId } : undefined);
        return reject(Object.assign(new Error(res?.error ?? 'Failed'), { code: res?.code, data }) as AckError);
      }
      resolve((res.data ?? (res as { message?: T }).message) as T);
    });
  });
}
