import { createHash } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { AccessToken } from 'livekit-server-sdk';
import { expect } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@messenger/shared';

export const REPLICAS = (process.env.E2E_REPLICAS ?? 'http://localhost:3000,http://localhost:3001')
  .split(',')
  .map((s) => s.trim());
export const BASE = REPLICAS[0]!;
export const ORIGIN = process.env.E2E_ORIGIN ?? 'http://localhost:5173';
export const MAILPIT = process.env.E2E_MAILPIT ?? 'http://localhost:8025';

export type ChatClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Minimal HTTP client with a cookie jar, talking to a specific replica. */
export class Client {
  cookies = new Map<string, string>();
  constructor(public base = BASE) {}

  get cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  private store(res: Response) {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair!.indexOf('=');
      const name = pair!.slice(0, i);
      const value = pair!.slice(i + 1);
      if (/max-age=0/i.test(c) || value === '') this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async req<T = any>(method: string, path: string, body?: unknown, extra: RequestInit = {}): Promise<{ status: number; data: T; res: Response }> {
    const isForm = body instanceof FormData;
    const res = await fetch(this.base + path, {
      method,
      headers: {
        origin: ORIGIN,
        ...(body && !isForm ? { 'content-type': 'application/json' } : {}),
        ...(this.cookies.size ? { cookie: this.cookieHeader } : {}),
      },
      body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
      ...extra,
    });
    this.store(res);
    const text = await res.text();
    let data: any = text;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      /* binary or text */
    }
    return { status: res.status, data, res };
  }

  get<T = any>(path: string) {
    return this.req<T>('GET', path);
  }
  post<T = any>(path: string, body?: unknown) {
    return this.req<T>('POST', path, body ?? {});
  }
  patch<T = any>(path: string, body?: unknown) {
    return this.req<T>('PATCH', path, body ?? {});
  }
  put<T = any>(path: string, body?: unknown) {
    return this.req<T>('PUT', path, body ?? {});
  }
  del<T = any>(path: string) {
    return this.req<T>('DELETE', path);
  }

  async signIn(email: string, password: string) {
    const r = await this.post('/api/auth/sign-in/email', { email, password });
    if (r.status !== 200) throw new Error(`sign-in ${email} failed: ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }

  /** callProtocol: 2 = a client that can join SFU calls (omit = shipped P2P-only clients). */
  socket(base = this.base, opts: { callProtocol?: number } = {}): Promise<ChatClientSocket> {
    return new Promise((resolve, reject) => {
      const s: ChatClientSocket = io(base, {
        path: '/socket.io',
        transports: ['websocket'],
        auth: opts.callProtocol ? { callProtocol: opts.callProtocol } : {},
        extraHeaders: { cookie: this.cookieHeader, origin: ORIGIN },
        reconnection: false,
        forceNew: true,
      });
      s.once('connect', () => resolve(s));
      s.once('connect_error', (e) => reject(e));
    });
  }
}

/** A mobile-style socket: bearer token in the Socket.IO `auth`, no cookie and no Origin. */
export function bearerSocket(base: string, token: string): Promise<ChatClientSocket> {
  return new Promise((resolve, reject) => {
    const s: ChatClientSocket = io(base, {
      path: '/socket.io',
      transports: ['websocket'],
      auth: { token, callProtocol: 2 },
      reconnection: false,
      forceNew: true,
    });
    s.once('connect', () => resolve(s));
    s.once('connect_error', (e) => reject(e));
  });
}

export function waitFor<E extends keyof ServerToClientEvents>(
  s: ChatClientSocket,
  event: E,
  predicate: (...args: Parameters<ServerToClientEvents[E]>) => boolean = () => true,
  timeoutMs = 8000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      s.off(event, handler as never);
      reject(new Error(`timeout waiting for ${String(event)}`));
    }, timeoutMs);
    const handler = (...args: Parameters<ServerToClientEvents[E]>) => {
      if (!predicate(...args)) return;
      clearTimeout(t);
      s.off(event, handler as never);
      resolve(args[0]);
    };
    s.on(event, handler as never);
  });
}

export function emitAck<T = any>(s: ChatClientSocket, event: string, payload: unknown): Promise<T> {
  return new Promise((resolve) => (s as any).emit(event, payload, (res: T) => resolve(res)));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls Mailpit for the newest email to `to` and returns the first URL in its text. */
export async function latestLinkFor(to: string, contains: string, timeoutMs = 15000, since = Date.now() - 2000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  const seen = new Set<string>();
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const list = (await res.json()) as { messages: { ID: string; Created: string }[] };
    for (const m of list.messages ?? []) {
      if (new Date(m.Created).getTime() < since || seen.has(m.ID)) continue;
      seen.add(m.ID);
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Text: string };
      const url = msg.Text.match(/https?:\/\/\S+/g)?.find((u) => u.includes(contains));
      if (url) return url;
    }
    await sleep(500);
  }
  throw new Error(`no email with "${contains}" for ${to}`);
}

export const rand = () => Math.random().toString(36).slice(2, 8);

/**
 * Request like a mobile app: plain HTTP without browser Fetch-Metadata headers
 * (Node's fetch adds `sec-fetch-mode: cors`, which browsers-only checks react to).
 */
export function mobileRequest(
  url: string,
  method: string,
  headers: Record<string, string> = {},
  body?: unknown,
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; json: any }> {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body);
    const req = httpRequest(
      url,
      { method, headers: { ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}), ...headers } },
      (res) => {
        let text = '';
        res.on('data', (c) => (text += c));
        res.on('end', () => {
          let json: any = text;
          try {
            json = text ? JSON.parse(text) : undefined;
          } catch {
            /* not json */
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, json });
        });
      },
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin12345!';
export const PW = 'Passw0rd!x';

export async function createOrgWithOwner(admin: Client, name: string) {
  const slug = `${name.toLowerCase()}-${rand()}`;
  const ownerEmail = `owner-${slug}@example.com`;
  const r = await admin.post('/api/platform/orgs', { name, slug, ownerEmail, ownerName: `${name} Owner` });
  expect(r.status, JSON.stringify(r.data)).toBe(201);
  const link = await latestLinkFor(ownerEmail, 'reset-password');
  const token = new URL(link).pathname.split('/').pop()!;
  const reset = await new Client().post('/api/auth/reset-password', { newPassword: PW, token });
  expect(reset.status, JSON.stringify(reset.data)).toBe(200);
  const owner = new Client();
  await owner.signIn(ownerEmail, PW);
  return { orgId: r.data.id as string, owner, ownerEmail };
}

export async function inviteAndRegister(owner: Client, orgId: string, base = BASE) {
  const email = `member-${rand()}@example.com`;
  const inv = await owner.post('/api/auth/organization/invite-member', { email, role: 'member', organizationId: orgId });
  expect(inv.status, JSON.stringify(inv.data)).toBe(200);
  const link = await latestLinkFor(email, '/invite/');
  const token = link.split('/invite/')[1]!;
  const member = new Client(base);
  const info = await member.get(`/api/invitations/${token}`);
  expect(info.status).toBe(200);
  expect(info.data.email).toBe(email);
  expect(info.data.userExists).toBe(false);
  const reg = await member.post(`/api/invitations/${token}/register`, { name: `Member ${email}`, password: PW });
  expect(reg.status, JSON.stringify(reg.data)).toBe(201);
  const me = await member.get('/api/me');
  return { member, email, userId: me.data.user.id as string, me: me.data };
}

// --- LiveKit webhooks (signed like LiveKit does, with the api's LIVEKIT_API_KEY/SECRET) ------
export const LIVEKIT_KEY = process.env.E2E_LIVEKIT_KEY ?? 'devkey';
export const LIVEKIT_SECRET = process.env.E2E_LIVEKIT_SECRET ?? 'secret';

export async function postWebhook(base: string, event: Record<string, unknown>, opts: { secret?: string; tamper?: boolean } = {}) {
  const body = JSON.stringify({ id: `EV_${rand()}${rand()}`, createdAt: String(Math.floor(Date.now() / 1000)), ...event });
  const at = new AccessToken(LIVEKIT_KEY, opts.secret ?? LIVEKIT_SECRET);
  at.sha256 = createHash('sha256').update(body).digest('base64');
  const res = await fetch(`${base}/api/calls/livekit/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/webhook+json', authorization: await at.toJwt() },
    body: opts.tamper ? body.replace('"event"', '"event" ') : body,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : undefined, body };
}

/** Claims of a LiveKit JWT (not verified; the server signed it). */
export function jwtClaims(token: string): any {
  return JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8'));
}
