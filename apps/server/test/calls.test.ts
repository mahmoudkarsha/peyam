/**
 * Calls e2e: group (SFU) calls across replicas, moderation, screen sharing, recording
 * settings / notices and recording access. Same setup as e2e.test.ts.
 *
 * LiveKit: SFU tests need the api to run with LIVEKIT_* set and the dev `livekit` container
 * up (deploy/docker-compose.dev.yml). Without it they are skipped (call:start answers
 * SFU_UNAVAILABLE). LiveKit webhooks are simulated: the test signs them with the dev
 * key/secret (E2E_LIVEKIT_KEY / E2E_LIVEKIT_SECRET) and posts them to replica B, because no
 * real WebRTC participant joins from Node.
 * Recording: the settings tests need EGRESS_ENABLED=true on the api; without a running
 * Egress the start fails, which exercises the failure path. The "recording file" test
 * simulates Egress by uploading an object to the recording key and posting egress_ended.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  BASE,
  Client,
  MAILPIT,
  REPLICAS,
  type ChatClientSocket,
  createOrgWithOwner,
  emitAck,
  inviteAndRegister,
  jwtClaims,
  postWebhook,
  sleep,
  waitFor,
} from './helpers.js';

const B = REPLICAS[1] ?? BASE;
const room = (orgId: string, callId: string) => `org_${orgId}_call_${callId}`;

function noEvent(s: ChatClientSocket, event: string, ms = 800): Promise<boolean> {
  return new Promise((resolve) => {
    const h = () => resolve(false);
    s.once(event as never, h as never);
    setTimeout(() => {
      s.off(event as never, h as never);
      resolve(true);
    }, ms);
  });
}

async function mailTo(to: string, subjectContains: string, since: number, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const list = (await res.json()) as { messages: { Subject: string; Created: string }[] };
    if (list.messages?.some((m) => new Date(m.Created).getTime() >= since - 2000 && m.Subject.includes(subjectContains))) return true;
    await sleep(500);
  }
  return false;
}

describe('Calls e2e', () => {
  const admin = new Client();
  let orgA: Awaited<ReturnType<typeof createOrgWithOwner>>;
  let orgB: Awaited<ReturnType<typeof createOrgWithOwner>>;
  let ownerId: string;
  let m1: Awaited<ReturnType<typeof inviteAndRegister>>; // member, on replica B
  let m2: Awaited<ReturnType<typeof inviteAndRegister>>; // org admin
  let group: { id: string };
  let channel: { id: string };
  let direct: { id: string };
  let ownerSock: ChatClientSocket;
  let m1Sock: ChatClientSocket;
  let m1OldSock: ChatClientSocket;
  let m2Sock: ChatClientSocket;
  let sfu = false;
  let mongo: MongoClient | null = null;
  const sockets: ChatClientSocket[] = [];

  beforeAll(async () => {
    await admin.signIn(ADMIN_EMAIL, ADMIN_PASSWORD);
    orgA = await createOrgWithOwner(admin, 'Callers');
    orgB = await createOrgWithOwner(admin, 'Other');
    ownerId = (await orgA.owner.get('/api/me')).data.user.id;
    m1 = await inviteAndRegister(orgA.owner, orgA.orgId, B);
    m2 = await inviteAndRegister(orgA.owner, orgA.orgId);
    const promote = await orgA.owner.patch(`/api/members/${m2.userId}`, { role: 'admin' });
    expect(promote.status, JSON.stringify(promote.data)).toBe(200);

    group = (await orgA.owner.post('/api/conversations/groups', { type: 'group', name: 'Huddle', memberIds: [m1.userId, m2.userId] })).data;
    channel = (await orgA.owner.post('/api/conversations/groups', { type: 'channel', name: 'Announcements', memberIds: [m1.userId] })).data;
    direct = (await orgA.owner.post('/api/conversations/direct', { userId: m1.userId })).data;

    ownerSock = await orgA.owner.socket(REPLICAS[0], { callProtocol: 2 });
    m1Sock = await m1.member.socket(B, { callProtocol: 2 });
    m1OldSock = await m1.member.socket(B); // a shipped P2P-only app
    m2Sock = await m2.member.socket(REPLICAS[0], { callProtocol: 2 });
    sockets.push(ownerSock, m1Sock, m1OldSock, m2Sock);
    await sleep(300);

    // Is the SFU configured? (call:start on a group answers SFU_UNAVAILABLE otherwise.)
    const probe = await emitAck(ownerSock, 'call:start', { conversationId: group.id, video: false });
    sfu = probe.ok;
    if (probe.ok) await emitAck(ownerSock, 'call:end-all', { callId: probe.data.callId });
    else expect(probe.code).toBe('SFU_UNAVAILABLE');
    // Read-only peeks at the calls collection (audit, recording file id).
    mongo = new MongoClient(process.env.E2E_MONGO_URI ?? 'mongodb://localhost:27017/messenger?directConnection=true');
    await mongo.connect();
  }, 90_000);

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect());
    await mongo?.close();
  });

  it('refuses calls in channels on both paths', async () => {
    const start = await emitAck(ownerSock, 'call:start', { conversationId: channel.id, video: false });
    expect(start).toMatchObject({ ok: false, code: 'CALLS_NOT_ALLOWED' });
    const invite = await emitAck(ownerSock, 'call:invite', { conversationId: channel.id, video: false, sdp: 'x' });
    expect(invite).toMatchObject({ ok: false, code: 'CALLS_NOT_ALLOWED' });
  });

  it('keeps unrecorded 1:1 calls peer-to-peer, with screen-share relay', async () => {
    const start = await emitAck(ownerSock, 'call:start', { conversationId: direct.id, video: true });
    expect(start).toMatchObject({ ok: true, data: { mode: 'p2p', callId: '', sfu: null, recorded: false } });

    const incoming = waitFor(m1Sock, 'call:incoming', (c) => c.conversationId === direct.id);
    const inv = await emitAck(ownerSock, 'call:invite', { conversationId: direct.id, video: true, sdp: 'offer' });
    expect(inv.ok, JSON.stringify(inv)).toBe(true);
    const call = await incoming;
    expect(call.mode).toBe('p2p');
    expect((await emitAck(m1Sock, 'call:answer', { callId: call.callId, sdp: 'answer' })).ok).toBe(true);

    const screen = waitFor(m1Sock, 'call:screen', (e) => e.callId === call.callId);
    expect((await emitAck(ownerSock, 'call:screen', { callId: call.callId, active: true })).ok).toBe(true);
    expect(await screen).toEqual({ callId: call.callId, userId: ownerId, active: true });

    await orgA.owner.patch('/api/org/settings', { allowScreenShare: false });
    await sleep(100);
    const denied = await emitAck(ownerSock, 'call:screen', { callId: call.callId, active: true });
    expect(denied).toMatchObject({ ok: false, code: 'SCREEN_SHARE_DISABLED' });
    await orgA.owner.patch('/api/org/settings', { allowScreenShare: true });

    const msg = waitFor(ownerSock, 'message:new', (m) => m.type === 'call' && m.call?.callId === call.callId);
    ownerSock.emit('call:end', { callId: call.callId });
    expect((await msg).call).toMatchObject({ mode: 'p2p', status: 'ended', recorded: false });
  });

  it('runs a group call across replicas (rings, join, webhooks, one call per conversation)', async (ctx) => {
    if (!sfu) ctx.skip();
    const ring = waitFor(m1Sock, 'call:incoming', (c) => c.conversationId === group.id);
    const started = waitFor(m2Sock, 'call:started', (c) => c.conversationId === group.id);
    const oldRing = noEvent(m1OldSock, 'call:incoming', 1500);
    const start = await emitAck(ownerSock, 'call:start', { conversationId: group.id, video: true });
    expect(start.ok, JSON.stringify(start)).toBe(true);
    const callId = start.data.callId as string;
    expect(start.data).toMatchObject({ mode: 'sfu', recorded: false, conversationId: group.id });
    expect(start.data.sfu.url).toMatch(/^wss?:\/\//);
    expect(jwtClaims(start.data.sfu.token)).toMatchObject({ sub: ownerId, video: { room: room(orgA.orgId, callId), roomJoin: true } });
    expect(await ring).toMatchObject({ callId, mode: 'sfu', sdp: '', fromUserId: ownerId });
    expect(await started).toMatchObject({ callId, startedBy: ownerId });
    expect(await oldRing).toBe(true); // protocol-1 sockets are not rung for SFU calls

    // A second "Call" press joins instead of starting another call.
    const again = await emitAck(m2Sock, 'call:start', { conversationId: group.id, video: false });
    expect(again).toMatchObject({ ok: false, code: 'CALL_IN_PROGRESS', callId });

    const active = await m1.member.get('/api/calls/active');
    expect(active.data.map((c: any) => c.callId)).toContain(callId);

    // Join over REST (a phone woken by push) on replica B; a member of another org can't.
    expect((await orgB.owner.post(`/api/calls/${callId}/join`)).status).toBe(404);
    const join = await m1.member.post(`/api/calls/${callId}/join`);
    expect(join.status, JSON.stringify(join.data)).toBe(200);
    expect(jwtClaims(join.data.sfu.token).video.canPublishSources).toEqual(['microphone', 'camera', 'screen_share', 'screen_share_audio']);

    // Webhooks may land on any replica.
    const parts = waitFor(m2Sock, 'call:participants', (p) => p.callId === callId && p.participantIds.length === 2);
    const r = room(orgA.orgId, callId);
    expect((await postWebhook(B, { event: 'participant_joined', room: { name: r }, participant: { identity: ownerId } })).status).toBe(200);
    const joinedM1 = { event: 'participant_joined', id: `EV_m1_${callId}`, room: { name: r }, participant: { identity: m1.userId } };
    expect((await postWebhook(REPLICAS[0]!, joinedM1)).data).toEqual({ ok: true });
    expect((await postWebhook(B, joinedM1)).data).toEqual({ ok: true, duplicate: true });
    expect((await parts).participantIds.sort()).toEqual([ownerId, m1.userId].sort());
    // Identities without a seat (e.g. the recorder) are ignored.
    await postWebhook(B, { event: 'participant_joined', room: { name: r }, participant: { identity: 'EG_recorder' } });
    expect((await m1.member.get('/api/calls/active')).data.find((c: any) => c.callId === callId).participantIds).toHaveLength(2);

    // Screen sharing: one sharer at a time.
    const on = waitFor(ownerSock, 'call:screen', (e) => e.userId === m1.userId && e.active);
    await postWebhook(B, { event: 'track_published', room: { name: r }, participant: { identity: m1.userId }, track: { sid: 'TR_m1s', source: 'SCREEN_SHARE' } });
    await on;
    const off = waitFor(ownerSock, 'call:screen', (e) => e.userId === m1.userId && !e.active);
    await postWebhook(B, { event: 'track_published', room: { name: r }, participant: { identity: ownerId }, track: { sid: 'TR_os', source: 'SCREEN_SHARE' } });
    await off;
    expect((await m1.member.get('/api/calls/active')).data.find((c: any) => c.callId === callId).screenSharerId).toBe(ownerId);

    // Bad signatures and forged rooms are rejected.
    expect((await postWebhook(B, { event: 'room_finished', room: { name: r } }, { tamper: true })).status).toBe(401);
    expect((await postWebhook(B, { event: 'room_finished', room: { name: r } }, { secret: 'not-the-secret-not-the-secret-123' })).status).toBe(401);
    expect((await postWebhook(B, { event: 'room_finished', room: { name: room(orgB.orgId, callId) } })).status).toBe(403);

    // Moderation: plain members and admins outside the call can't.
    await postWebhook(B, { event: 'track_published', room: { name: r }, participant: { identity: m1.userId }, track: { sid: 'TR_m1a', source: 'MICROPHONE' } });
    expect(await emitAck(m1Sock, 'call:mute', { callId, userId: ownerId, kind: 'audio' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(await emitAck(m2Sock, 'call:mute', { callId, userId: m1.userId, kind: 'audio' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect((await m2.member.post(`/api/calls/${callId}/end-all`)).status).toBe(403);
    // The org admin joins: now allowed. (No real media in this test: LiveKit doesn't know the
    // participant, so the mute itself answers NOT_IN_CALL.)
    await m2.member.post(`/api/calls/${callId}/join`);
    await postWebhook(B, { event: 'participant_joined', room: { name: r }, participant: { identity: m2.userId } });
    const mute = await emitAck(m2Sock, 'call:mute', { callId, userId: m1.userId, kind: 'audio' });
    expect(mute.ok || mute.code === 'NOT_IN_CALL', JSON.stringify(mute)).toBe(true);

    // The host removes m1, who can't rejoin.
    const removed = waitFor(m1Sock, 'call:ended', (e) => e.callId === callId && e.reason === 'removed');
    expect(await emitAck(ownerSock, 'call:remove', { callId, userId: m1.userId })).toMatchObject({ ok: true });
    await removed;
    expect(await emitAck(m1Sock, 'call:join', { callId })).toMatchObject({ ok: false, code: 'CALL_REMOVED' });

    // End for everyone: the conversation gets call:ended and the call log message.
    const ended = waitFor(m2Sock, 'call:ended', (e) => e.callId === callId && e.conversationId === group.id);
    const log = waitFor(m2Sock, 'message:new', (m) => m.type === 'call' && m.call?.callId === callId);
    expect(await emitAck(ownerSock, 'call:end-all', { callId })).toMatchObject({ ok: true });
    expect((await ended).reason).toBe('ended-by-host');
    expect((await log).call).toMatchObject({ mode: 'sfu', status: 'ended', recorded: false });
    expect((await m1.member.get('/api/calls/active')).data.find((c: any) => c.callId === callId)).toBeUndefined();

    if (mongo) {
      const doc = await mongo.db().collection('calls').findOne({ _id: callId as never });
      // A mute that LiveKit couldn't apply (NOT_IN_CALL) is not audited.
      expect(doc?.moderation.map((m: any) => m.action)).toEqual([...(mute.ok ? ['mute-audio'] : []), 'remove', 'end-all']);
      expect(doc?.status).toBe('ended');
    }
  });

  it('mints tokens without screen share when the org disallows it', async (ctx) => {
    if (!sfu) ctx.skip();
    await orgA.owner.patch('/api/org/settings', { allowScreenShare: false, allowVideo: false });
    await sleep(100);
    const start = await emitAck(ownerSock, 'call:start', { conversationId: group.id, video: false });
    expect(start.ok, JSON.stringify(start)).toBe(true);
    expect(jwtClaims(start.data.sfu.token).video.canPublishSources).toEqual(['microphone']);
    await emitAck(ownerSock, 'call:end-all', { callId: start.data.callId });
    await orgA.owner.patch('/api/org/settings', { allowScreenShare: true, allowVideo: true, allowGroupCalls: false });
    await sleep(100);
    expect(await emitAck(ownerSock, 'call:start', { conversationId: group.id, video: false })).toMatchObject({ ok: false, code: 'GROUP_CALLS_DISABLED' });
    await orgA.owner.patch('/api/org/settings', { allowGroupCalls: true });
  });

  it('keeps recording settings owner-only and alerts every member', async (ctx) => {
    const adminTry = await m2.member.patch('/api/org/settings', { recordCalls: true });
    expect(adminTry.status).toBe(403);
    expect((await m1.member.patch('/api/org/settings', { recordingRetentionDays: 7 })).status).toBe(403);

    const since = Date.now();
    const notice = waitFor(m1Sock, 'org:recording-notice', (n) => n.recordCalls).catch(() => null);
    const on = await orgA.owner.patch('/api/org/settings', { recordCalls: true });
    if (on.status === 503) {
      expect(on.data.code).toBe('RECORDING_UNAVAILABLE');
      ctx.skip(); // api runs without EGRESS_ENABLED
    }
    expect(on.status, JSON.stringify(on.data)).toBe(200);
    expect(on.data.recordCalls).toBe(true);
    expect(on.data.recordCallsChangedAt).toBeTruthy();
    expect(await notice).toEqual({ recordCalls: true, changedAt: on.data.recordCallsChangedAt });
    // Subject is in the member's language (default Kurmanji); it names the org.
    expect(await mailTo(m1.email, 'Callers', since)).toBe(true);
    expect(await mailTo(m2.email, 'Callers', since)).toBe(true);

    // Offline/next load: /me carries the notice until acknowledged.
    expect((await m2.member.get('/api/me')).data.active.recordingNotice).toEqual({ recordCalls: true, changedAt: on.data.recordCallsChangedAt });
    const ack = await m2.member.post('/api/me/recording-notice/ack', { changedAt: on.data.recordCallsChangedAt });
    expect(ack.status, JSON.stringify(ack.data)).toBe(200);
    expect(ack.data).toEqual({ recordingNotice: null });
    expect((await m2.member.get('/api/me')).data.active.recordingNotice).toBeNull();
    expect((await m1.member.get('/api/me')).data.active.recordingNotice).not.toBeNull();
  });

  it('routes every call through the SFU while recording, and old clients must upgrade', async (ctx) => {
    const s = (await orgA.owner.get('/api/org/settings')).data;
    if (!s.recordCalls || !sfu) ctx.skip();
    expect(await emitAck(m1OldSock, 'call:invite', { conversationId: direct.id, video: false, sdp: 'x' })).toMatchObject({
      ok: false,
      code: 'CLIENT_UPGRADE_REQUIRED',
    });
    expect(await emitAck(ownerSock, 'call:invite', { conversationId: direct.id, video: false, sdp: 'x' })).toMatchObject({ ok: false, code: 'SFU_REQUIRED' });

    // 1:1 goes SFU; the callee's new client rings with recorded: true.
    const ring = waitFor(m1Sock, 'call:incoming', (c) => c.conversationId === direct.id);
    const start = await emitAck(ownerSock, 'call:start', { conversationId: direct.id, video: false });
    expect(start.ok, JSON.stringify(start)).toBe(true);
    expect(start.data).toMatchObject({ mode: 'sfu', recorded: true });
    expect(await ring).toMatchObject({ mode: 'sfu', recorded: true });
    const callId = start.data.callId as string;

    // First participant: the api starts Egress (once). Without a running Egress, LiveKit
    // refuses: the recording is marked failed, participants see the indicator go off and
    // owners are told. The call goes on.
    const r = room(orgA.orgId, callId);
    const recording = waitFor(m1Sock, 'call:recording', (e) => e.callId === callId, 20000);
    const failedToOwner = waitFor(ownerSock, 'call:recording-failed', (e) => e.callId === callId, 20000).catch(() => null);
    await postWebhook(B, { event: 'participant_joined', room: { name: r }, participant: { identity: ownerId } });
    const rec = await recording;
    if (!rec.active) expect(await failedToOwner).toEqual({ callId, conversationId: direct.id });

    // A 1:1 SFU call ends when either side leaves.
    const ended = waitFor(m1Sock, 'call:ended', (e) => e.callId === callId && e.conversationId === direct.id);
    await postWebhook(B, { event: 'participant_left', room: { name: r }, participant: { identity: ownerId } });
    expect((await ended).reason).toBe('ended');
  });

  it('serves recordings only to the owner and the platform admin, with an audit log', async (ctx) => {
    // Access rules hold whether or not there are recordings.
    expect((await m2.member.get('/api/org/recordings')).status).toBe(403); // org admin
    expect((await m1.member.get('/api/org/recordings')).status).toBe(403); // participant
    expect((await orgA.owner.get('/api/org/recordings')).status).toBe(200);
    expect((await admin.get(`/api/platform/orgs/${orgA.orgId}/recordings`)).status).toBe(200);
    expect((await orgA.owner.get(`/api/platform/orgs/${orgA.orgId}/recordings`)).status).toBe(403);

    const s = (await orgA.owner.get('/api/org/settings')).data;
    if (!s.recordCalls || !sfu || !mongo) ctx.skip();

    // Simulate Egress: a recorded call, an uploaded object at the recording key, egress_ended.
    const start = await emitAck(ownerSock, 'call:start', { conversationId: group.id, video: true });
    expect(start.ok, JSON.stringify(start)).toBe(true);
    const callId = start.data.callId as string;
    const r = room(orgA.orgId, callId);
    await postWebhook(B, { event: 'participant_joined', room: { name: r }, participant: { identity: ownerId } });
    await sleep(1500);
    const doc = await mongo!.db().collection('calls').findOne({ _id: callId as never });
    expect(doc?.recording?.key).toMatch(new RegExp(`^orgs/${orgA.orgId}/recordings/\\d{4}/\\d{2}/${callId}\\.mp4$`));
    const egressId = doc!.recording.egressId ?? `EG_sim_${callId.slice(0, 8)}`;
    const s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:8333',
      region: 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? 'messenger', secretAccessKey: process.env.S3_SECRET_KEY ?? 'messenger-secret' },
    });
    const bytes = Buffer.alloc(4096, 7);
    await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET ?? 'messenger', Key: doc!.recording.key, Body: bytes, ContentType: 'video/mp4' }));
    await emitAck(ownerSock, 'call:end-all', { callId });
    const egressEnded = await postWebhook(B, {
      event: 'egress_ended',
      egressInfo: { egressId, roomName: r, status: 'EGRESS_COMPLETE', fileResults: [{ filename: doc!.recording.key, size: String(bytes.length), duration: '5000000000' }] },
    });
    expect(egressEnded.status, JSON.stringify(egressEnded.data)).toBe(200);

    // The worker finalizes it into a recording file.
    let item: any;
    for (let i = 0; i < 40 && item?.status !== 'ready'; i++) {
      await sleep(500);
      item = (await orgA.owner.get('/api/org/recordings')).data.items.find((x: any) => x.callId === callId);
    }
    expect(item).toMatchObject({ status: 'ready', size: bytes.length, mime: 'video/mp4', durationSec: 5, conversationName: 'Huddle' });

    const file = await fetch(`${BASE}/api/org/recordings/${callId}/file`, { headers: { cookie: orgA.owner.cookieHeader, range: 'bytes=0-99' } });
    expect(file.status).toBe(206);
    expect(file.headers.get('content-type')).toBe('video/mp4');
    expect((await file.arrayBuffer()).byteLength).toBe(100);
    expect((await admin.get(`/api/platform/orgs/${orgA.orgId}/recordings/${callId}/file?download=1`)).status).toBe(200);
    expect((await m2.member.get(`/api/org/recordings/${callId}/file`)).status).toBe(403);
    expect((await orgB.owner.get(`/api/org/recordings/${callId}/file`)).status).toBe(404);
    expect((await orgB.owner.get('/api/org/recordings')).data.items).toEqual([]);
    expect((await admin.get(`/api/platform/orgs/${orgB.orgId}/recordings/${callId}/file`)).status).toBe(404);

    // The normal file route never serves it, even to the uploader (the call's host).
    const finalDoc = await mongo!.db().collection('calls').findOne({ _id: callId as never });
    expect((await orgA.owner.get(`/api/files/${finalDoc!.recording.fileId}`)).status).toBe(404);

    // The call log message is marked recorded.
    const hist = await m1.member.get(`/api/conversations/${group.id}/messages`);
    expect(hist.data.find((m: any) => m.call?.callId === callId)?.call.recorded).toBe(true);

    // Delete, and the audit log shows owner + platform-admin access.
    expect((await orgA.owner.del(`/api/org/recordings/${callId}`)).status).toBe(204);
    expect((await orgA.owner.get('/api/org/recordings')).data.items.find((x: any) => x.callId === callId)).toBeUndefined();
    const log = (await orgA.owner.get(`/api/org/recordings/access-log?callId=${callId}`)).data;
    expect(log.map((l: any) => `${l.actorKind}:${l.action}`).sort()).toEqual(['owner:delete', 'owner:play', 'platform-admin:download']);
    expect((await m2.member.get('/api/org/recordings/access-log')).status).toBe(403);
  });

  it('lets the platform admin turn recording off (lighter notice)', async (ctx) => {
    const s = (await orgA.owner.get('/api/org/settings')).data;
    if (!s.recordCalls) ctx.skip();
    const notice = waitFor(m1Sock, 'org:recording-notice', (n) => !n.recordCalls);
    const off = await admin.patch(`/api/platform/orgs/${orgA.orgId}`, { recordCalls: false });
    expect(off.status, JSON.stringify(off.data)).toBe(200);
    expect(off.data.settings.recordCalls).toBe(false);
    expect((await notice).recordCalls).toBe(false);
  });
});
