import { describe, expect, it } from 'vitest';
import {
  RING_ALL_MAX_MEMBERS,
  canModerate,
  ownerOnlyViolations,
  parseCallProtocol,
  recordingNoticeFor,
  ringsEveryone,
  selectCallPath,
} from './call-policy.js';

const settings = { allowCalls: true, allowVideo: true, allowGroupCalls: true, recordCalls: false };
const base = {
  settings,
  conversationType: 'direct' as const,
  video: false,
  sfuAvailable: true,
  egressAvailable: true,
  clientProtocol: 2,
};

describe('selectCallPath', () => {
  it.each([
    // recordCalls × conversation type
    [false, 'direct', { ok: true, mode: 'p2p' }],
    [false, 'group', { ok: true, mode: 'sfu' }],
    [false, 'channel', { ok: false, code: 'CALLS_NOT_ALLOWED' }],
    [true, 'direct', { ok: true, mode: 'sfu' }],
    [true, 'group', { ok: true, mode: 'sfu' }],
    [true, 'channel', { ok: false, code: 'CALLS_NOT_ALLOWED' }],
  ] as const)('recordCalls=%s %s', (recordCalls, conversationType, expected) => {
    expect(selectCallPath({ ...base, settings: { ...settings, recordCalls }, conversationType })).toEqual(expected);
  });

  it('checks org policies first', () => {
    expect(selectCallPath({ ...base, settings: { ...settings, allowCalls: false } })).toEqual({ ok: false, code: 'CALLS_DISABLED' });
    expect(selectCallPath({ ...base, video: true, settings: { ...settings, allowVideo: false } })).toEqual({ ok: false, code: 'VIDEO_DISABLED' });
    expect(selectCallPath({ ...base, conversationType: 'group', settings: { ...settings, allowGroupCalls: false } })).toEqual({
      ok: false,
      code: 'GROUP_CALLS_DISABLED',
    });
  });

  it('needs the SFU for group calls, and Egress for recorded calls', () => {
    expect(selectCallPath({ ...base, conversationType: 'group', sfuAvailable: false })).toEqual({ ok: false, code: 'SFU_UNAVAILABLE' });
    // 1:1 P2P keeps working without LiveKit
    expect(selectCallPath({ ...base, sfuAvailable: false, egressAvailable: false })).toEqual({ ok: true, mode: 'p2p' });
    const recorded = { ...base, settings: { ...settings, recordCalls: true } };
    expect(selectCallPath({ ...recorded, sfuAvailable: false })).toEqual({ ok: false, code: 'SFU_UNAVAILABLE' });
    expect(selectCallPath({ ...recorded, egressAvailable: false })).toEqual({ ok: false, code: 'RECORDING_UNAVAILABLE' });
  });

  it('asks old clients to upgrade for SFU calls only', () => {
    expect(selectCallPath({ ...base, clientProtocol: 1 })).toEqual({ ok: true, mode: 'p2p' });
    expect(selectCallPath({ ...base, conversationType: 'group', clientProtocol: 1 })).toEqual({ ok: false, code: 'CLIENT_UPGRADE_REQUIRED' });
    expect(selectCallPath({ ...base, clientProtocol: 1, settings: { ...settings, recordCalls: true } })).toEqual({
      ok: false,
      code: 'CLIENT_UPGRADE_REQUIRED',
    });
  });
});

describe('parseCallProtocol', () => {
  it('defaults to 1', () => {
    expect(parseCallProtocol(undefined)).toBe(1);
    expect(parseCallProtocol('x')).toBe(1);
    expect(parseCallProtocol(0)).toBe(1);
    expect(parseCallProtocol(2.5)).toBe(1);
    expect(parseCallProtocol(2)).toBe(2);
    expect(parseCallProtocol('2')).toBe(2);
  });
});

describe('ringsEveryone', () => {
  it('rings 1:1 and groups up to the limit', () => {
    expect(ringsEveryone('direct', 2)).toBe(true);
    expect(ringsEveryone('group', RING_ALL_MAX_MEMBERS)).toBe(true);
    expect(ringsEveryone('group', RING_ALL_MAX_MEMBERS + 1)).toBe(false);
  });
});

describe('canModerate', () => {
  const m = {
    actorId: 'a',
    hostId: 'h',
    conversationRole: 'member',
    conversationType: 'group' as const,
    isOrgAdmin: false,
    actorInCall: true,
  };

  it.each([
    ['host', { actorId: 'h' }, true],
    ['group admin', { conversationRole: 'admin' }, true],
    ['plain member', {}, false],
    ['org admin / owner', { isOrgAdmin: true }, true],
    ['org admin not in the call', { isOrgAdmin: true, actorInCall: false }, false],
    ['host not in the call', { actorId: 'h', actorInCall: false }, false],
    ['admin role in a direct chat does not count', { conversationRole: 'admin', conversationType: 'direct' as const }, false],
  ])('%s', (_label, patch, expected) => {
    expect(canModerate({ ...m, ...patch })).toBe(expected);
  });
});

describe('ownerOnlyViolations', () => {
  it('lets only owners change recording settings', () => {
    expect(ownerOnlyViolations({ recordCalls: true }, 'owner')).toEqual([]);
    expect(ownerOnlyViolations({ recordCalls: true }, 'member,owner')).toEqual([]);
    expect(ownerOnlyViolations({ recordCalls: true, recordingRetentionDays: 30 }, 'admin')).toEqual([
      'recordCalls',
      'recordingRetentionDays',
    ]);
    expect(ownerOnlyViolations({ recordingRetentionDays: null }, 'admin')).toEqual(['recordingRetentionDays']);
    expect(ownerOnlyViolations({ allowVideo: false }, 'admin')).toEqual([]);
  });
});

describe('recordingNoticeFor', () => {
  const changedAt = '2026-10-10T10:00:00.000Z';
  const on = { recordCalls: true, recordCallsChangedAt: changedAt };
  const before = new Date('2026-10-01T00:00:00Z');
  const after = new Date('2026-10-11T00:00:00Z');

  it('is pending until acknowledged', () => {
    expect(recordingNoticeFor(on, null, before)).toEqual({ recordCalls: true, changedAt });
    expect(recordingNoticeFor(on, new Date(changedAt), before)).toBeNull();
    expect(recordingNoticeFor(on, before, before)).toEqual({ recordCalls: true, changedAt });
  });

  it('shows "recording on" to members who join later, not "recording off"', () => {
    expect(recordingNoticeFor(on, null, after)).toEqual({ recordCalls: true, changedAt });
    expect(recordingNoticeFor({ recordCalls: false, recordCallsChangedAt: changedAt }, null, after)).toBeNull();
    expect(recordingNoticeFor({ recordCalls: false, recordCallsChangedAt: changedAt }, null, before)).toEqual({ recordCalls: false, changedAt });
  });

  it('is null when recording was never changed', () => {
    expect(recordingNoticeFor({ recordCalls: false, recordCallsChangedAt: null }, null, before)).toBeNull();
  });
});
