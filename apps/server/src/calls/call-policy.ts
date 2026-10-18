import { CALL_PROTOCOL_VERSION, type CallMode, type ConversationType, OWNER_ONLY_SETTINGS } from '@messenger/shared';
import { hasOrgRole } from '../auth/access.js';

/**
 * Pure call rules (no I/O), shared by the socket and REST paths and unit-tested in
 * call-policy.spec.ts.
 */

/** Groups up to this size ring every member; bigger groups only get call:started. */
export const RING_ALL_MAX_MEMBERS = 16;
/** A removed participant can't rejoin that call for this long. */
export const REMOVED_BLOCK_S = 5 * 60;

export type CallErrorCode =
  | 'CALLS_DISABLED'
  | 'VIDEO_DISABLED'
  | 'CALLS_NOT_ALLOWED'
  | 'GROUP_CALLS_DISABLED'
  | 'SFU_UNAVAILABLE'
  | 'RECORDING_UNAVAILABLE'
  | 'CLIENT_UPGRADE_REQUIRED';

export interface PathInput {
  settings: {
    allowCalls: boolean;
    allowVideo: boolean;
    allowGroupCalls: boolean;
    recordCalls: boolean;
  };
  conversationType: ConversationType;
  video: boolean;
  sfuAvailable: boolean;
  egressAvailable: boolean;
  /** CALL_PROTOCOL_VERSION spoken by the caller's client (1 = P2P only) */
  clientProtocol: number;
}

export type PathResult = { ok: true; mode: CallMode } | { ok: false; code: CallErrorCode };

/** The server picks the media path at call start (clients never choose it). */
export function selectCallPath(p: PathInput): PathResult {
  const s = p.settings;
  if (!s.allowCalls) return { ok: false, code: 'CALLS_DISABLED' };
  if (p.video && !s.allowVideo) return { ok: false, code: 'VIDEO_DISABLED' };
  if (p.conversationType === 'channel') return { ok: false, code: 'CALLS_NOT_ALLOWED' };

  let mode: CallMode;
  if (s.recordCalls) {
    // Every call is recorded, so every call goes through the SFU (1:1 included).
    if (!p.sfuAvailable) return { ok: false, code: 'SFU_UNAVAILABLE' };
    if (!p.egressAvailable) return { ok: false, code: 'RECORDING_UNAVAILABLE' };
    mode = 'sfu';
  } else if (p.conversationType === 'direct') {
    mode = 'p2p';
  } else {
    if (!s.allowGroupCalls) return { ok: false, code: 'GROUP_CALLS_DISABLED' };
    if (!p.sfuAvailable) return { ok: false, code: 'SFU_UNAVAILABLE' };
    mode = 'sfu';
  }
  if (mode === 'sfu' && p.clientProtocol < CALL_PROTOCOL_VERSION) return { ok: false, code: 'CLIENT_UPGRADE_REQUIRED' };
  return { ok: true, mode };
}

/** Normalizes the handshake's `auth.callProtocol` (absent or junk = 1). */
export function parseCallProtocol(v: unknown): number {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1000 ? n : 1;
}

/** Whether a group call rings everyone (≤ RING_ALL_MAX_MEMBERS) or only shows a banner. */
export function ringsEveryone(conversationType: ConversationType, memberCount: number): boolean {
  return conversationType === 'direct' || memberCount <= RING_ALL_MAX_MEMBERS;
}

export interface ModeratorInput {
  actorId: string;
  hostId: string;
  /** role in the call's conversation ('admin' | 'member') */
  conversationRole: string;
  conversationType: ConversationType;
  /** org owner or org admin */
  isOrgAdmin: boolean;
  /** the actor is connected to the call */
  actorInCall: boolean;
}

/** Host, group admins, and org owners/admins may moderate, but only while they are in the call. */
export function canModerate(m: ModeratorInput): boolean {
  if (!m.actorInCall) return false;
  if (m.actorId === m.hostId) return true;
  if (m.conversationType !== 'direct' && m.conversationRole === 'admin') return true;
  return m.isOrgAdmin;
}

/** Settings in the body that only the org owner may change (empty = allowed). */
export function ownerOnlyViolations(body: Record<string, unknown>, role: string): string[] {
  if (hasOrgRole(role, ['owner'])) return [];
  return OWNER_ONLY_SETTINGS.filter((k) => body[k] !== undefined);
}

/**
 * The recording notice a member still has to acknowledge, or null.
 * - acknowledged the current change → null
 * - joined after recording was turned off → nothing to tell
 */
export function recordingNoticeFor(
  settings: { recordCalls: boolean; recordCallsChangedAt: string | null },
  ackAt: Date | null,
  memberSince: Date | null,
): { recordCalls: boolean; changedAt: string } | null {
  if (!settings.recordCallsChangedAt) return null;
  const changedAt = new Date(settings.recordCallsChangedAt);
  if (ackAt && ackAt.getTime() >= changedAt.getTime()) return null;
  if (!settings.recordCalls && memberSince && memberSince.getTime() > changedAt.getTime()) return null;
  return { recordCalls: settings.recordCalls, changedAt: settings.recordCallsChangedAt };
}
