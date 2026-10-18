import { createHash } from 'node:crypto';
import { AccessToken, TokenVerifier, TrackSource } from 'livekit-server-sdk';
import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../../config/env.js';
import { LiveKitService } from './livekit.service.js';
import { LiveKitWebhookService } from './livekit-webhook.service.js';

const KEY = 'devkey';
const SECRET = 'unit-test-secret-unit-test-secret-0123';
const env = { LIVEKIT_URL: 'http://livekit:7880', LIVEKIT_API_KEY: KEY, LIVEKIT_API_SECRET: SECRET, EGRESS_ENABLED: false } as Env;

async function sign(body: string, secret = SECRET) {
  const at = new AccessToken(KEY, secret);
  at.sha256 = createHash('sha256').update(body).digest('base64');
  return at.toJwt();
}

describe('LiveKitService', () => {
  const lk = new LiveKitService(env);

  it('is disabled without configuration', () => {
    const off = new LiveKitService({ EGRESS_ENABLED: true, LIVEKIT_API_KEY: '', LIVEKIT_API_SECRET: '' } as unknown as Env);
    expect(off.enabled).toBe(false);
    expect(off.egressEnabled).toBe(false);
    expect(lk.enabled).toBe(true);
    expect(lk.egressEnabled).toBe(false);
    expect(lk.publicUrl).toBe('ws://livekit:7880');
  });

  it('puts tenancy in the room name', () => {
    const name = LiveKitService.roomName('65f0a1b2c3d4e5f6a7b8c9d0', '0b8f6c1e-1111-4222-8333-444455556666');
    expect(LiveKitService.parseRoomName(name)).toEqual({
      orgId: '65f0a1b2c3d4e5f6a7b8c9d0',
      callId: '0b8f6c1e-1111-4222-8333-444455556666',
    });
    expect(LiveKitService.parseRoomName('some-other-room')).toBeNull();
    expect(LiveKitService.parseRoomName('org_a_call_b_call_c')).toBeNull();
  });

  it('builds the recording key under the org prefix', () => {
    expect(LiveKitService.recordingKey('o1', 'c1', new Date('2026-03-05T10:00:00Z'))).toBe('orgs/o1/recordings/2026/03/c1.mp4');
  });

  it.each([
    [{ allowVideo: true, allowScreenShare: true }, ['microphone', 'camera', 'screen_share', 'screen_share_audio']],
    [{ allowVideo: false, allowScreenShare: true }, ['microphone', 'screen_share', 'screen_share_audio']],
    [{ allowVideo: true, allowScreenShare: false }, ['microphone', 'camera']],
    [{ allowVideo: false, allowScreenShare: false }, ['microphone']],
  ])('mints tokens whose publish sources follow the org settings %o', async (policy, expected) => {
    const jwt = await lk.token({ room: 'org_o_call_c', identity: 'u1', name: 'User', ...policy });
    const claims = await new TokenVerifier(KEY, SECRET).verify(jwt);
    expect(claims.sub).toBe('u1');
    expect(claims.video?.room).toBe('org_o_call_c');
    expect(claims.video?.roomJoin).toBe(true);
    expect(claims.video?.roomAdmin).toBeUndefined();
    expect(claims.video?.canPublishSources).toEqual(expected);
    expect(Number(claims.exp) - Number(claims.nbf ?? claims.iat ?? 0)).toBeLessThanOrEqual(10 * 60 + 5);
  });
});

/** In-memory stand-ins for Redis and the call services. */
function setup(opts: { docOrg?: string; liveOrg?: string | null } = {}) {
  const store = new Map<string, string>();
  const redis = {
    set: vi.fn(async (k: string, v: string, ..._args: unknown[]) => {
      if (store.has(k)) return null;
      store.set(k, v);
      return 'OK';
    }),
    del: vi.fn(async (k: string) => (store.delete(k) ? 1 : 0)),
  };
  const live = opts.liveOrg === null ? null : { callId: 'c1', orgId: opts.liveOrg ?? 'orgA', mode: 'sfu' };
  const sfu = {
    get: vi.fn(async () => live),
    onParticipantJoined: vi.fn(async () => undefined),
    onParticipantLeft: vi.fn(async () => undefined),
    onTrackPublished: vi.fn(async () => undefined),
    onTrackUnpublished: vi.fn(async () => undefined),
    onRoomFinished: vi.fn(async () => undefined),
    recordingEnded: vi.fn(async () => undefined),
    recordingFailed: vi.fn(async () => undefined),
  };
  const records = {
    findById: vi.fn(async () => ({ _id: 'c1', orgId: opts.docOrg ?? 'orgA', conversationId: 'conv1', recording: null })),
    setRecording: vi.fn(async () => undefined),
  };
  const svc = new LiveKitWebhookService(redis as never, new LiveKitService(env), sfu as never, records as never);
  return { svc, sfu, records, redis };
}

const joined = (room = 'org_orgA_call_c1', id = 'EV_1') =>
  JSON.stringify({ event: 'participant_joined', id, room: { sid: 'RM_1', name: room }, participant: { sid: 'PA_1', identity: 'u1' } });

describe('LiveKitWebhookService', () => {
  it('rejects unsigned or tampered webhooks', async () => {
    const { svc, sfu } = setup();
    const body = joined();
    await expect(svc.handle(body, undefined)).rejects.toMatchObject({ status: 401 });
    await expect(svc.handle(body, await sign(body, 'wrong-secret-wrong-secret-wrong-secret'))).rejects.toMatchObject({ status: 401 });
    await expect(svc.handle(body.replace('u1', 'u2'), await sign(body))).rejects.toMatchObject({ status: 401 });
    expect(sfu.onParticipantJoined).not.toHaveBeenCalled();
  });

  it('dispatches a valid event once (LiveKit retries are idempotent)', async () => {
    const { svc, sfu } = setup();
    const body = joined();
    expect(await svc.handle(body, await sign(body))).toEqual({ ok: true });
    expect(await svc.handle(body, await sign(body))).toEqual({ ok: true, duplicate: true });
    expect(sfu.onParticipantJoined).toHaveBeenCalledTimes(1);
    expect(sfu.onParticipantJoined).toHaveBeenCalledWith(expect.objectContaining({ callId: 'c1' }), 'u1');
  });

  it('rejects a room whose org does not match the stored call', async () => {
    const forged = joined('org_orgB_call_c1', 'EV_2');
    const a = setup();
    await expect(a.svc.handle(forged, await sign(forged))).rejects.toMatchObject({ status: 403 });
    const b = setup({ docOrg: 'orgA', liveOrg: 'orgB' });
    const body = joined('org_orgA_call_c1', 'EV_3');
    await expect(b.svc.handle(body, await sign(body))).rejects.toMatchObject({ status: 403 });
    expect(a.sfu.onParticipantJoined).not.toHaveBeenCalled();
    expect(b.sfu.onParticipantJoined).not.toHaveBeenCalled();
  });

  it('ignores rooms it did not create', async () => {
    const { svc } = setup();
    const body = joined('someone-elses-room', 'EV_4');
    expect(await svc.handle(body, await sign(body))).toEqual({ ok: true, ignored: 'foreign-room' });
  });

  it('lets a failed handler be retried', async () => {
    const { svc, sfu } = setup();
    sfu.onParticipantJoined.mockRejectedValueOnce(new Error('mongo down'));
    const body = joined('org_orgA_call_c1', 'EV_5');
    await expect(svc.handle(body, await sign(body))).rejects.toThrow('mongo down');
    expect(await svc.handle(body, await sign(body))).toEqual({ ok: true });
    expect(sfu.onParticipantJoined).toHaveBeenCalledTimes(2);
  });

  it('tracks screen shares', async () => {
    const { svc, sfu } = setup();
    const body = JSON.stringify({
      event: 'track_published',
      id: 'EV_6',
      room: { name: 'org_orgA_call_c1' },
      participant: { identity: 'u1' },
      track: { sid: 'TR_1', source: 'SCREEN_SHARE' },
    });
    await svc.handle(body, await sign(body));
    expect(sfu.onTrackPublished).toHaveBeenCalledWith(expect.anything(), 'u1', TrackSource.SCREEN_SHARE, 'TR_1');
  });
});
