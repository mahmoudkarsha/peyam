/**
 * End-to-end tests against running replicas (see test/README.md):
 *   E2E_REPLICAS=http://localhost:3000,http://localhost:3001 npm run test:e2e -w @messenger/server
 * Requires: dev infra (docker compose), a worker, and the platform admin
 * (bootstrap-admin --password Admin12345!).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  BASE,
  Client,
  REPLICAS,
  type ChatClientSocket,
  emitAck,
  latestLinkFor,
  mobileRequest,
  rand,
  sleep,
  waitFor,
} from './helpers.js';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin12345!';
const PW = 'Passw0rd!x';

async function createOrgWithOwner(admin: Client, name: string) {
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

async function inviteAndRegister(owner: Client, orgId: string, base = BASE) {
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

describe('Messenger e2e', () => {
  const admin = new Client();
  let orgA: Awaited<ReturnType<typeof createOrgWithOwner>>;
  let ownerId: string;
  let m1: Awaited<ReturnType<typeof inviteAndRegister>>;
  const sockets: ChatClientSocket[] = [];

  beforeAll(async () => {
    await admin.signIn(ADMIN_EMAIL, ADMIN_PASSWORD);
    orgA = await createOrgWithOwner(admin, 'Acme');
    ownerId = (await orgA.owner.get('/api/me')).data.user.id;
    // Member talks to the second replica: everything below crosses nodes.
    m1 = await inviteAndRegister(orgA.owner, orgA.orgId, REPLICAS[1] ?? BASE);
  }, 60_000);

  afterAll(() => sockets.forEach((s) => s.disconnect()));

  it('rejects unauthenticated and non-admin access', async () => {
    expect((await new Client().get('/api/me')).status).toBe(401);
    expect((await orgA.owner.get('/api/platform/orgs')).status).toBe(403);
    expect((await new Client().post('/api/auth/sign-up/email', { email: `x${rand()}@example.com`, password: PW, name: 'x' })).status).not.toBe(200);
  });

  it('returns the active org on /me with permissions', async () => {
    const me = (await orgA.owner.get('/api/me')).data;
    expect(me.active.org.id).toBe(orgA.orgId);
    expect(me.active.permissions.isOwner).toBe(true);
    expect(me.active.profile.handle).toBeTruthy();
    expect(m1.me.active.org.id).toBe(orgA.orgId);
    expect(m1.me.active.permissions.canCreateGroups).toBe(false);
  });

  it('verifies contacts by handle within the org', async () => {
    const handle = m1.me.active.profile.handle;
    const r = await orgA.owner.get(`/api/contacts/verify?handle=${encodeURIComponent(handle)}`);
    expect(r.status).toBe(200);
    expect(r.data.userId).toBe(m1.userId);
    expect((await orgA.owner.get('/api/contacts/verify?handle=nobody-here')).status).toBe(404);
  });

  it('delivers messages and receipts in real time across replicas', async () => {
    const conv = await orgA.owner.post('/api/conversations/direct', { userId: m1.userId });
    expect(conv.status, JSON.stringify(conv.data)).toBe(201);
    const ownerSock = await orgA.owner.socket(REPLICAS[0]);
    const memberSock = await m1.member.socket(REPLICAS[1] ?? REPLICAS[0]);
    sockets.push(ownerSock, memberSock);
    await sleep(300);

    const incoming = waitFor(memberSock, 'message:new', (m) => m.conversationId === conv.data.id);
    const uid = crypto.randomUUID();
    const ack = await emitAck(ownerSock, 'message:send', { uid, conversationId: conv.data.id, type: 'text', text: 'hello' });
    expect(ack.ok, JSON.stringify(ack)).toBe(true);
    const msg = await incoming;
    expect(msg.text).toBe('hello');
    expect(msg.senderId).toBe(ownerId);

    // Idempotent retry returns the same message.
    const again = await emitAck(ownerSock, 'message:send', { uid, conversationId: conv.data.id, type: 'text', text: 'hello' });
    expect(again.message.id).toBe(ack.message.id);

    const receipt = waitFor(ownerSock, 'receipt:update', (r) => r.userId === m1.userId && r.readSeq >= msg.seq);
    memberSock.emit('receipt:read', { conversationId: conv.data.id, seq: msg.seq });
    expect((await receipt).readSeq).toBe(msg.seq);

    const hist = await m1.member.get(`/api/conversations/${conv.data.id}/messages`);
    expect(hist.data.map((m: any) => m.text)).toContain('hello');

    // Edit + delete propagate.
    const edited = waitFor(memberSock, 'message:updated', (m) => m.id === msg.id && !!m.editedAt);
    await emitAck(ownerSock, 'message:edit', { messageId: msg.id, text: 'hello!' });
    expect((await edited).text).toBe('hello!');
    const delByOther = await emitAck(memberSock, 'message:delete', { messageId: msg.id });
    expect(delByOther.ok).toBe(false);
    const deleted = waitFor(memberSock, 'message:updated', (m) => m.id === msg.id && !!m.deletedAt);
    await emitAck(ownerSock, 'message:delete', { messageId: msg.id });
    expect((await deleted).text).toBeNull();

    // Typing relays to the other side only.
    const typing = waitFor(memberSock, 'typing', (t) => t.userId === ownerId);
    ownerSock.emit('typing', { conversationId: conv.data.id, typing: true });
    expect((await typing).typing).toBe(true);
  });

  it('creates groups and channels with permissions', async () => {
    const denied = await m1.member.post('/api/conversations/groups', { type: 'group', name: 'Nope', memberIds: [] });
    expect(denied.status).toBe(403);

    const memberSock = sockets[1]!;
    const upsert = waitFor(memberSock, 'conversation:upsert', (c) => c.name === 'Team');
    const g = await orgA.owner.post('/api/conversations/groups', { type: 'group', name: 'Team', memberIds: [m1.userId] });
    expect(g.status).toBe(201);
    expect((await upsert).myRole).toBe('member');

    // The member's socket (other replica) joined the room via the adapter: it gets messages.
    const got = waitFor(memberSock, 'message:new', (m) => m.conversationId === g.data.id);
    await emitAck(sockets[0]!, 'message:send', { uid: crypto.randomUUID(), conversationId: g.data.id, type: 'text', text: 'team!' });
    expect((await got).text).toBe('team!');

    // Channel: only admins post.
    const ch = await orgA.owner.post('/api/conversations/groups', { type: 'channel', name: 'News', memberIds: [m1.userId] });
    await sleep(300);
    const post = await emitAck(memberSock, 'message:send', { uid: crypto.randomUUID(), conversationId: ch.data.id, type: 'text', text: 'hi' });
    expect(post.ok).toBe(false);
    expect(post.code).toBe('CHANNEL_READ_ONLY');

    // Grant group creation to the member.
    const upd = await orgA.owner.patch(`/api/members/${m1.userId}`, { canCreateGroups: true });
    expect(upd.status, JSON.stringify(upd.data)).toBe(200);
    expect((await m1.member.post('/api/conversations/groups', { type: 'group', name: 'Mine', memberIds: [] })).status).toBe(201);

    // Remove the member from the group: they get conversation:removed.
    const removed = waitFor(memberSock, 'conversation:removed', (p) => p.conversationId === g.data.id);
    expect((await orgA.owner.del(`/api/conversations/${g.data.id}/members/${m1.userId}`)).status).toBe(204);
    await removed;
    expect((await m1.member.get(`/api/conversations/${g.data.id}`)).status).toBe(404);
  });

  it('uploads and downloads files with access control', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const form = new FormData();
    form.append('file', new Blob([png]), 'dot.png');
    const up = await orgA.owner.req('POST', '/api/files', form);
    expect(up.status, JSON.stringify(up.data)).toBe(201);
    expect(up.data.mime).toBe('image/png');

    // Not yet shared: member can't read it.
    expect((await m1.member.get(`/api/files/${up.data.fileId}`)).status).toBe(403);

    const conv = (await orgA.owner.post('/api/conversations/direct', { userId: m1.userId })).data;
    const ack = await emitAck(sockets[0]!, 'message:send', {
      uid: crypto.randomUUID(), conversationId: conv.id, type: 'image', fileId: up.data.fileId,
    });
    expect(ack.ok, JSON.stringify(ack)).toBe(true);
    const dl = await m1.member.get(`/api/files/${up.data.fileId}`);
    expect(dl.status).toBe(200);
    expect(dl.res.headers.get('content-type')).toBe('image/png');

    // Spoofed type is rejected by magic bytes.
    const bad = new FormData();
    bad.append('file', new Blob([Buffer.from('MZ\x90\x00 not really a pdf')]), 'evil.pdf');
    expect((await orgA.owner.req('POST', '/api/files', bad)).status).toBe(400);
  });

  it('isolates tenants', async () => {
    const orgB = await createOrgWithOwner(admin, 'Beta');
    const convA = (await orgA.owner.get('/api/conversations')).data[0];
    expect((await orgB.owner.get(`/api/conversations/${convA.id}`)).status).toBe(404);
    expect((await orgB.owner.get(`/api/conversations/${convA.id}/messages`)).status).toBe(404);
    expect((await orgB.owner.post('/api/conversations/direct', { userId: m1.userId })).status).toBe(404);
    const handle = m1.me.active.profile.handle;
    expect((await orgB.owner.get(`/api/contacts/verify?handle=${handle}`)).status).toBe(404);
    const bSock = await orgB.owner.socket();
    sockets.push(bSock);
    const send = await emitAck(bSock, 'message:send', { uid: crypto.randomUUID(), conversationId: convA.id, type: 'text', text: 'x' });
    expect(send.ok).toBe(false);
  });

  it('supports multi-org users with an org switcher', async () => {
    const orgC = await createOrgWithOwner(admin, 'Gamma');
    // Invite the existing member of org A into org C.
    const since = Date.now();
    const inv = await orgC.owner.post('/api/auth/organization/invite-member', { email: m1.email, role: 'member', organizationId: orgC.orgId });
    expect(inv.status).toBe(200);
    const token = (await latestLinkFor(m1.email, '/invite/', 15000, since)).split('/invite/')[1]!;
    expect((await m1.member.get(`/api/invitations/${token}`)).data.userExists).toBe(true);
    const acc = await m1.member.post(`/api/invitations/${token}/accept`);
    expect(acc.status, JSON.stringify(acc.data)).toBe(201);
    const me = (await m1.member.get('/api/me')).data;
    expect(me.memberships.map((m: any) => m.orgId).sort()).toEqual([orgA.orgId, orgC.orgId].sort());
    await m1.member.post('/api/auth/organization/set-active', { organizationId: orgA.orgId });
    expect((await m1.member.get('/api/me')).data.active.org.id).toBe(orgA.orgId);
  });

  it('enforces the single-device policy set by the owner', async () => {
    expect((await m1.member.patch('/api/org/settings', { singleDevice: true })).status).toBe(403);
    const s = await orgA.owner.patch('/api/org/settings', { singleDevice: true });
    expect(s.status).toBe(200);
    expect(s.data.singleDevice).toBe(true);

    const deviceOne = new Client();
    await deviceOne.signIn(orgA.ownerEmail, PW);
    const sock = await deviceOne.socket();
    const kicked = waitFor(sock, 'session:force-logout');
    const deviceTwo = new Client(REPLICAS[1] ?? BASE);
    await deviceTwo.signIn(orgA.ownerEmail, PW);
    expect((await kicked).reason).toBe('single-device');
    expect((await deviceOne.get('/api/me')).status).toBe(401);
    expect((await deviceTwo.get('/api/me')).status).toBe(200);
    orgA.owner = deviceTwo;
    await orgA.owner.patch('/api/org/settings', { singleDevice: false });
  });

  it('runs 1:1 call signaling across replicas', async () => {
    const ownerSock = await orgA.owner.socket(REPLICAS[0]);
    const memberSock = await m1.member.socket(REPLICAS[1] ?? REPLICAS[0]);
    sockets.push(ownerSock, memberSock);
    const conv = (await orgA.owner.post('/api/conversations/direct', { userId: m1.userId })).data;
    const turn = await orgA.owner.get('/api/calls/turn-credentials');
    expect(turn.status).toBe(200);

    const incoming = waitFor(memberSock, 'call:incoming');
    const inv = await emitAck(ownerSock, 'call:invite', { conversationId: conv.id, video: true, sdp: 'offer-sdp' });
    expect(inv.ok, JSON.stringify(inv)).toBe(true);
    const call = await incoming;
    expect(call.sdp).toBe('offer-sdp');

    // A callee woken by push can fetch the ringing call's offer over REST.
    const pending = await m1.member.get('/api/calls/pending');
    expect(pending.data).toMatchObject({ callId: call.callId, sdp: 'offer-sdp', video: true });
    expect((await orgA.owner.get('/api/calls/pending')).data).toEqual({});

    ownerSock.emit('call:ice', { callId: call.callId, candidate: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 } });
    await sleep(200);
    const answered = waitFor(ownerSock, 'call:answered');
    const ice = waitFor(memberSock, 'call:ice');
    expect((await emitAck(memberSock, 'call:answer', { callId: call.callId, sdp: 'answer-sdp' })).ok).toBe(true);
    expect((await answered).sdp).toBe('answer-sdp');
    expect((await ice).candidate.candidate).toBe('candidate:1');

    // Pending call lookup (used by phones woken by a push) is cleared once answered.
    expect((await m1.member.get('/api/calls/pending')).data).toEqual({});

    // Busy while in a call.
    const busy = await emitAck(ownerSock, 'call:invite', { conversationId: conv.id, video: false, sdp: 'x' });
    expect(busy.ok).toBe(false);

    const ended = waitFor(memberSock, 'call:ended');
    ownerSock.emit('call:end', { callId: call.callId });
    expect((await ended).reason).toBe('ended');
  });

  it('registers mobile devices for push (bearer auth)', async () => {
    // Mobile clients authenticate with a bearer token and send no Origin / cookies.
    const signIn = await mobileRequest(`${BASE}/api/auth/sign-in/email`, 'POST', {}, { email: m1.email, password: PW });
    expect(signIn.status, JSON.stringify(signIn.json)).toBe(200);
    const token = signIn.headers['set-auth-token'] as string;
    expect(token).toBeTruthy();
    const auth = { authorization: `Bearer ${token}` };
    expect((await mobileRequest(`${BASE}/api/me`, 'GET', auth)).status).toBe(200);
    const reg = await mobileRequest(`${BASE}/api/push/devices`, 'POST', auth, { token: 'fcm-token-1234567890', platform: 'android' });
    expect(reg.status, JSON.stringify(reg.json)).toBe(204);
    expect((await mobileRequest(`${BASE}/api/push/config`, 'GET', auth)).json.fcm).toEqual({ enabled: false });
    // Better Auth endpoints used by the app (org switch) work with bearer + no Origin.
    const active = await mobileRequest(`${BASE}/api/auth/organization/set-active`, 'POST', auth, { organizationId: orgA.orgId });
    expect(active.status, JSON.stringify(active.json)).toBe(200);
    expect((await mobileRequest(`${BASE}/api/push/devices`, 'DELETE', auth, { token: 'fcm-token-1234567890' })).status).toBe(204);
  });

  it('exports org data as NDJSON for owners only', async () => {
    expect((await m1.member.get('/api/org/export')).status).toBe(403);
    const r = await orgA.owner.get('/api/org/export');
    expect(r.status).toBe(200);
    const lines = String(r.data).trim().split(/\r?\n/).map((l) => JSON.parse(l));
    expect(lines[0].type).toBe('org');
    expect(lines.some((l: any) => l.type === 'member')).toBe(true);
    expect(lines.some((l: any) => l.type === 'message')).toBe(true);
  });

  it('exposes presence through Redis', async () => {
    const sock = sockets.find((s) => s.connected)!;
    const res = await emitAck(sock, 'presence:query', { userIds: [m1.userId, ownerId] });
    expect(res.ok).toBe(true);
    expect(res.data.find((p: any) => p.userId === m1.userId).online).toBe(true);
  });
});
