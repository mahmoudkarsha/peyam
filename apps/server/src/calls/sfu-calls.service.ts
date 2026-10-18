import { InjectQueue } from '@nestjs/bullmq';
import { HttpException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { TrackSource } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import {
  type ActiveCallDto,
  type CallEndedEvent,
  type CallJoinResponse,
  type CallMutePayload,
  type ConversationType,
  rooms,
} from '@messenger/shared';
import { AuthDbService } from '../auth/auth-db.service.js';
import type { Actor } from '../conversations/actor.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { QUEUES, REDIS } from '../infra/tokens.js';
import { type OrgState, OrgSettingsService } from '../orgs/org-settings.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { callError } from './call-errors.js';
import { CALL_TTL_S, callKeys, delIfEquals } from './call-keys.js';
import { REMOVED_BLOCK_S, canModerate, ringsEveryone } from './call-policy.js';
import { CallRecordsService } from './call-records.service.js';
import { LiveKitService, isNotFound } from './livekit/livekit.service.js';
import { RING_TIMEOUT_MS } from './p2p-calls.service.js';
import { SocketDirectory } from './socket-directory.js';

/** Busy hold between getting a token and connecting (then extended to the call TTL). */
const JOIN_HOLD_S = 120;

/** Live SFU call state in Redis (`call:{id}` hash). */
export interface SfuCallState {
  callId: string;
  orgId: string;
  conversationId: string;
  conversationType: ConversationType;
  mode: 'sfu';
  room: string;
  hostId: string;
  /** direct calls: the other member */
  peerId: string;
  video: string;
  recorded: string;
  status: 'ringing' | 'active';
  startedAt: string;
  /** '' | 'starting' | LiveKit egress id | 'failed' */
  egressId?: string;
  screenSharer?: string;
  screenTrack?: string;
}

/** Push job for SFU calls (ring / stop ringing / "call started" banner for big groups). */
export interface SfuCallPushJob {
  orgId: string;
  callId: string;
  conversationId: string;
  callerId: string;
  userIds: string[];
  video: boolean;
  recorded: boolean;
  state: 'ringing' | 'ended' | 'started';
}

/** Recording jobs handled by the worker (QUEUES.recordings). */
export interface FinalizeRecordingJob {
  orgId: string;
  callId: string;
  egressId: string;
  key: string;
  size: number;
  durationSec: number;
}
export interface RecordingFailedJob {
  orgId: string;
  callId: string;
  conversationId: string;
  error: string;
}

export interface SfuSession {
  sessionId: string;
  /** socket that asked (excluded from "answered elsewhere") */
  socketId?: string;
}

/**
 * Group calls and recorded calls through LiveKit. Stateless: live state is in Redis,
 * history in Mongo; LiveKit webhooks (any replica) keep both in sync.
 */
@Injectable()
export class SfuCallsService {
  private readonly logger = new Logger(SfuCallsService.name);

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @InjectQueue(QUEUES.calls) private readonly queue: Queue,
    @InjectQueue(QUEUES.push) private readonly pushQueue: Queue<SfuCallPushJob>,
    @InjectQueue(QUEUES.recordings) private readonly recordingsQueue: Queue,
    private readonly livekit: LiveKitService,
    private readonly convs: ConversationsService,
    private readonly orgSettings: OrgSettingsService,
    private readonly realtime: RealtimeService,
    private readonly records: CallRecordsService,
    private readonly authDb: AuthDbService,
    private readonly sockets: SocketDirectory,
  ) {}

  async get(callId: string): Promise<SfuCallState | null> {
    const h = await this.redis.hgetall(callKeys.call(callId));
    return h.callId && h.mode === 'sfu' ? (h as unknown as SfuCallState) : null;
  }

  private async getForActor(actor: Actor, callId: string): Promise<SfuCallState> {
    const call = await this.get(callId);
    if (!call || call.orgId !== actor.orgId) throw callError('CALL_NOT_FOUND');
    return call;
  }

  private async membership(actor: Actor, conversationId: string) {
    try {
      return await this.convs.requireMembership(actor, conversationId);
    } catch (err) {
      if (err instanceof NotFoundException) throw callError('CALL_NOT_FOUND');
      throw err;
    }
  }

  private async joinInfo(call: SfuCallState, actor: Actor, settings: OrgState): Promise<CallJoinResponse> {
    const user = await this.authDb.findUser(actor.userId);
    const token = await this.livekit.token({
      room: call.room,
      identity: actor.userId,
      name: user?.name ?? '',
      allowVideo: settings.allowVideo,
      allowScreenShare: settings.allowScreenShare,
    });
    return {
      callId: call.callId,
      conversationId: call.conversationId,
      mode: 'sfu',
      video: call.video === '1',
      recorded: call.recorded === '1',
      sfu: { url: this.livekit.publicUrl, token },
    };
  }

  /** Holds the user's busy key for this call (fails if they're in another call). */
  private async holdBusy(userId: string, callId: string, ttl: number): Promise<boolean> {
    const key = callKeys.busy(userId);
    if (await this.redis.set(key, callId, 'EX', ttl, 'NX')) return true;
    if ((await this.redis.get(key)) !== callId) return false;
    await this.redis.expire(key, ttl);
    return true;
  }

  // ---------------------------------------------------------------------------
  // start / join / leave
  // ---------------------------------------------------------------------------

  async start(
    actor: Actor,
    session: SfuSession,
    conv: { _id: unknown; type: string; directKey?: string | null; memberCount?: number | null },
    video: boolean,
    settings: OrgState,
  ): Promise<CallJoinResponse> {
    const conversationId = String(conv._id);
    const type = conv.type as ConversationType;
    const peerId = type === 'direct' ? (conv.directKey?.split(':').find((id) => id !== actor.userId) ?? '') : '';

    // A second "Call" press joins the running call instead.
    const existingId = await this.redis.get(callKeys.conv(conversationId));
    if (existingId) {
      if (await this.get(existingId)) throw callError('CALL_IN_PROGRESS', { callId: existingId });
      await delIfEquals(this.redis, callKeys.conv(conversationId), existingId);
    }

    // Old callee apps can't join SFU calls: tell the caller instead of ringing nobody.
    if (peerId) {
      const [all, capable] = await Promise.all([
        this.sockets.count(rooms.orgUser(actor.orgId, peerId)),
        this.sockets.count(rooms.orgUserSfu(actor.orgId, peerId)),
      ]);
      if (all && capable === 0) throw callError('CLIENT_UPGRADE_REQUIRED');
    }

    const callId = randomUUID();
    if (!(await this.redis.set(callKeys.conv(conversationId), callId, 'EX', CALL_TTL_S, 'NX'))) {
      throw callError('CALL_IN_PROGRESS', { callId: (await this.redis.get(callKeys.conv(conversationId))) ?? '' });
    }
    const release = async () => {
      await delIfEquals(this.redis, callKeys.conv(conversationId), callId);
      await delIfEquals(this.redis, callKeys.busy(actor.userId), callId);
    };
    if (!(await this.holdBusy(actor.userId, callId, JOIN_HOLD_S))) {
      await delIfEquals(this.redis, callKeys.conv(conversationId), callId);
      throw callError('ALREADY_IN_CALL');
    }
    if (peerId && (await this.redis.exists(callKeys.busy(peerId)))) {
      await release();
      throw callError('BUSY');
    }

    const recorded = settings.recordCalls;
    const room = LiveKitService.roomName(actor.orgId, callId);
    try {
      // +1: the recorder (Egress) joins the room as a hidden participant.
      await this.livekit.createRoom(room, settings.maxCallParticipants + (recorded ? 1 : 0));
    } catch (err) {
      this.logger.error(`createRoom ${room} failed: ${(err as Error).message}`);
      await release();
      throw callError('SFU_UNAVAILABLE');
    }

    const startedAt = new Date();
    const state: SfuCallState = {
      callId,
      orgId: actor.orgId,
      conversationId,
      conversationType: type,
      mode: 'sfu',
      room,
      hostId: actor.userId,
      peerId,
      video: video ? '1' : '0',
      recorded: recorded ? '1' : '0',
      status: 'ringing',
      startedAt: startedAt.toISOString(),
    };
    await this.redis
      .multi()
      .hset(callKeys.call(callId), state as unknown as Record<string, string>)
      .expire(callKeys.call(callId), CALL_TTL_S)
      .hset(callKeys.seats(callId), actor.userId, session.sessionId)
      .expire(callKeys.seats(callId), CALL_TTL_S)
      .exec();
    await this.records.create({
      callId,
      orgId: actor.orgId,
      conversationId,
      conversationType: type,
      mode: 'sfu',
      video,
      startedBy: actor.userId,
      recorded,
      startedAt,
    });
    await this.queue.add('ring-timeout', { callId }, { delay: RING_TIMEOUT_MS, removeOnComplete: true, removeOnFail: true });
    await this.announce(state, conv.memberCount ?? 0);
    return this.joinInfo(state, actor, settings);
  }

  /** Rings 1:1 callees and small groups; bigger groups only get the "Join" banner. */
  private async announce(call: SfuCallState, memberCount: number) {
    const base = {
      callId: call.callId,
      conversationId: call.conversationId,
      video: call.video === '1',
      recorded: call.recorded === '1',
    };
    const others = call.peerId
      ? [call.peerId]
      : (await this.convs.listMemberIds(call.orgId, call.conversationId)).filter((id) => id !== call.hostId);

    if (call.conversationType !== 'direct') {
      this.realtime.toConversation(call.conversationId, 'call:started', { ...base, startedBy: call.hostId });
    }
    if (!ringsEveryone(call.conversationType, memberCount)) {
      await this.push({ ...base, orgId: call.orgId, callerId: call.hostId, userIds: others, state: 'started' });
      return;
    }
    // Members already in another call aren't rung.
    const busy = others.length ? await this.redis.mget(others.map((id) => callKeys.busy(id))) : [];
    const ring = others.filter((_, i) => !busy[i]);
    if (ring.length === 0) return;
    await this.redis.multi().sadd(callKeys.ringing(call.callId), ...ring).expire(callKeys.ringing(call.callId), CALL_TTL_S).exec();
    for (const userId of ring) {
      // Only sockets that speak SFU calls (protocol 2) get the ring.
      this.realtime.toRooms(rooms.orgUserSfu(call.orgId, userId), 'call:incoming', {
        ...base,
        fromUserId: call.hostId,
        sdp: '',
        mode: 'sfu',
      });
    }
    await this.push({ ...base, orgId: call.orgId, callerId: call.hostId, userIds: ring, state: 'ringing' });
  }

  private async push(job: SfuCallPushJob) {
    if (job.userIds.length === 0) return;
    await this.pushQueue.add('sfu-call', job, { removeOnComplete: true, removeOnFail: 100, attempts: 2 });
  }

  async join(actor: Actor, session: SfuSession, callId: string): Promise<CallJoinResponse> {
    const call = await this.getForActor(actor, callId);
    await this.membership(actor, call.conversationId);
    if (await this.redis.exists(callKeys.removed(callId, actor.userId))) throw callError('CALL_REMOVED');
    const settings = await this.orgSettings.get(actor.orgId);
    const inCall = await this.redis.sismember(callKeys.members(callId), actor.userId);
    if (!inCall && (await this.redis.scard(callKeys.members(callId))) >= settings.maxCallParticipants) {
      throw callError('CALL_FULL');
    }
    if (!(await this.holdBusy(actor.userId, callId, JOIN_HOLD_S))) throw callError('ALREADY_IN_CALL');
    await this.redis.hset(callKeys.seats(callId), actor.userId, session.sessionId);
    if (await this.redis.srem(callKeys.ringing(callId), actor.userId)) {
      // The user's other devices stop ringing.
      const room = rooms.orgUser(call.orgId, actor.userId);
      const event = { callId, reason: 'answered-elsewhere' as const };
      if (session.socketId) this.realtime.toRoomExcept(room, session.socketId, 'call:ended', event);
      else this.realtime.toRooms(room, 'call:ended', event);
    }
    return this.joinInfo(call, actor, settings);
  }

  /** Declines a ring (call:reject). A 1:1 call ends; a group call keeps going. */
  async reject(actor: Actor, call: SfuCallState) {
    if (call.orgId !== actor.orgId) return;
    if (!(await this.redis.srem(callKeys.ringing(call.callId), actor.userId))) return;
    if (call.peerId === actor.userId) {
      await this.end(call, 'rejected');
      return;
    }
    this.realtime.toOrgUser(call.orgId, actor.userId, 'call:ended', { callId: call.callId, reason: 'rejected' });
    await this.push(this.pushJob(call, [actor.userId], 'ended'));
  }

  /** call:end on an SFU call: leave (1:1 calls and a host alone in a ringing call end for everyone). */
  async hangup(actor: Actor, call: SfuCallState) {
    if (call.orgId !== actor.orgId) return;
    const isMember = await this.redis.sismember(callKeys.members(call.callId), actor.userId);
    const hasSeat = await this.redis.hexists(callKeys.seats(call.callId), actor.userId);
    if (!isMember && !hasSeat) return;
    if (call.conversationType === 'direct') {
      await this.end(call, 'ended');
      return;
    }
    await this.livekit.removeParticipant(call.room, actor.userId).catch(() => false);
    await this.left(call, actor.userId);
    if ((await this.redis.scard(callKeys.members(call.callId))) === 0) await this.end(call, 'ended');
  }

  async ringTimeout(call: SfuCallState) {
    if (call.status === 'ringing') {
      await this.end(call, 'timeout');
      return;
    }
    // Answered: stop ringing whoever didn't pick up.
    const pending = await this.redis.smembers(callKeys.ringing(call.callId));
    await this.redis.del(callKeys.ringing(call.callId));
    for (const userId of pending) {
      this.realtime.toOrgUser(call.orgId, userId, 'call:ended', { callId: call.callId, reason: 'timeout' });
    }
    await this.push(this.pushJob(call, pending, 'ended'));
  }

  private pushJob(call: SfuCallState, userIds: string[], state: SfuCallPushJob['state']): SfuCallPushJob {
    return {
      orgId: call.orgId,
      callId: call.callId,
      conversationId: call.conversationId,
      callerId: call.hostId,
      userIds,
      video: call.video === '1',
      recorded: call.recorded === '1',
      state,
    };
  }

  async active(actor: Actor): Promise<ActiveCallDto[]> {
    const convIds = await this.convs.listConversationIdsForUser(actor.orgId, actor.userId);
    if (convIds.length === 0) return [];
    const docs = await this.records.findLive(actor.orgId, convIds);
    const out: ActiveCallDto[] = [];
    for (const d of docs) {
      const call = await this.get(String(d._id));
      if (!call || call.orgId !== actor.orgId) continue;
      out.push({
        callId: call.callId,
        conversationId: call.conversationId,
        startedBy: call.hostId,
        video: call.video === '1',
        recorded: call.recorded === '1',
        participantIds: await this.redis.smembers(callKeys.members(call.callId)),
        screenSharerId: call.screenSharer || null,
        startedAt: call.startedAt,
      });
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // moderation (host, group admins, org owners/admins who are in the call)
  // ---------------------------------------------------------------------------

  private async requireModerator(actor: Actor, callId: string): Promise<SfuCallState> {
    const call = await this.getForActor(actor, callId);
    const { me } = await this.membership(actor, call.conversationId);
    const allowed = canModerate({
      actorId: actor.userId,
      hostId: call.hostId,
      conversationRole: me.role,
      conversationType: call.conversationType,
      isOrgAdmin: actor.isOrgAdmin,
      // Connected, or holding a seat (got a token, e.g. the host while LiveKit hasn't reported the join yet).
      actorInCall:
        Boolean(await this.redis.sismember(callKeys.members(callId), actor.userId)) ||
        Boolean(await this.redis.hexists(callKeys.seats(callId), actor.userId)),
    });
    if (!allowed) throw callError('FORBIDDEN');
    return call;
  }

  async mute(actor: Actor, p: CallMutePayload): Promise<void> {
    const call = await this.requireModerator(actor, p.callId);
    if (!(await this.redis.sismember(callKeys.members(call.callId), p.userId))) throw callError('NOT_IN_CALL');
    const sources =
      p.kind === 'audio'
        ? [TrackSource.MICROPHONE]
        : p.kind === 'video'
          ? [TrackSource.CAMERA]
          : [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO];
    try {
      const participant = await this.livekit.getParticipant(call.room, p.userId);
      if (!participant) throw callError('NOT_IN_CALL');
      const known = (await this.redis.hmget(callKeys.tracks(call.callId), ...sources.map((s) => `${p.userId}:${s}`))).filter(
        (s): s is string => Boolean(s),
      );
      const sids = known.length ? known : participant.tracks.filter((t) => sources.includes(t.source)).map((t) => t.sid);
      for (const sid of sids) await this.livekit.muteTrack(call.room, p.userId, sid);
    } catch (err) {
      if (err instanceof HttpException) throw err;
      if (isNotFound(err)) throw callError('NOT_IN_CALL');
      this.logger.error(`mute in ${call.room} failed: ${(err as Error).message}`);
      throw callError('SFU_UNAVAILABLE');
    }
    if (p.kind === 'screen') await this.screenStopped(call, p.userId);
    await this.records.moderation(call.orgId, call.callId, actor.userId, `mute-${p.kind}`, p.userId);
  }

  async remove(actor: Actor, callId: string, userId: string): Promise<void> {
    const call = await this.requireModerator(actor, callId);
    if (userId === actor.userId) throw callError('FORBIDDEN');
    await this.redis.set(callKeys.removed(callId, userId), '1', 'EX', REMOVED_BLOCK_S);
    await this.records.moderation(call.orgId, callId, actor.userId, 'remove', userId);
    await this.livekit.removeParticipant(call.room, userId).catch((err: Error) => {
      this.logger.warn(`removeParticipant ${userId} from ${call.room}: ${err.message}`);
      return false;
    });
    this.realtime.toOrgUser(call.orgId, userId, 'call:ended', { callId, reason: 'removed' });
    await this.redis.srem(callKeys.ringing(callId), userId);
    await this.left(call, userId);
    if (call.conversationType === 'direct') await this.end(call, 'ended');
  }

  async endAll(actor: Actor, callId: string): Promise<void> {
    const call = await this.requireModerator(actor, callId);
    await this.records.moderation(call.orgId, callId, actor.userId, 'end-all', null);
    await this.end(call, 'ended-by-host');
  }

  // ---------------------------------------------------------------------------
  // LiveKit webhooks (any replica; idempotent)
  // ---------------------------------------------------------------------------

  async onParticipantJoined(call: SfuCallState, userId: string): Promise<void> {
    // Only identities we minted a token for (the recorder and strangers are ignored).
    if (!(await this.redis.hexists(callKeys.seats(call.callId), userId))) return;
    await this.redis.sadd(callKeys.members(call.callId), userId);
    await this.redis.expire(callKeys.members(call.callId), CALL_TTL_S);
    await this.holdBusy(userId, call.callId, CALL_TTL_S);
    await this.redis.srem(callKeys.ringing(call.callId), userId);
    await this.records.participantJoined(call.orgId, call.callId, userId);
    const count = await this.redis.scard(callKeys.members(call.callId));
    if (count >= 2 && call.status === 'ringing') {
      await this.redis.hset(callKeys.call(call.callId), 'status', 'active');
      await this.records.markAnswered(call.orgId, call.callId);
    }
    // Egress is started by the worker (the webhook answers at once); HSETNX = once per call.
    if (call.recorded === '1' && (await this.redis.hsetnx(callKeys.call(call.callId), 'egressId', 'starting'))) {
      await this.recordingsQueue.add('start-recording', { callId: call.callId }, { jobId: `start-recording-${call.callId}`, attempts: 1, removeOnComplete: 1000 });
    }
    await this.emitParticipants(call);
  }

  async onParticipantLeft(call: SfuCallState, userId: string): Promise<void> {
    if (!(await this.redis.sismember(callKeys.members(call.callId), userId))) return;
    await this.left(call, userId);
    // A 1:1 call ends when either side leaves, like P2P.
    if (call.conversationType === 'direct') await this.end(call, 'ended');
  }

  /** Shared by leave, removal and webhooks. */
  private async left(call: SfuCallState, userId: string) {
    const removed = await this.redis.srem(callKeys.members(call.callId), userId);
    await delIfEquals(this.redis, callKeys.busy(userId), call.callId);
    const fields = (await this.redis.hkeys(callKeys.tracks(call.callId))).filter((f) => f.startsWith(`${userId}:`));
    if (fields.length) await this.redis.hdel(callKeys.tracks(call.callId), ...fields);
    if ((await this.redis.hget(callKeys.call(call.callId), 'screenSharer')) === userId) await this.screenStopped(call, userId);
    if (removed) {
      await this.records.participantLeft(call.orgId, call.callId, userId);
      await this.emitParticipants(call);
    }
  }

  private async emitParticipants(call: SfuCallState) {
    this.realtime.toConversation(call.conversationId, 'call:participants', {
      callId: call.callId,
      conversationId: call.conversationId,
      participantIds: await this.redis.smembers(callKeys.members(call.callId)),
    });
  }

  async onTrackPublished(call: SfuCallState, userId: string, source: TrackSource, sid: string): Promise<void> {
    await this.redis.hset(callKeys.tracks(call.callId), `${userId}:${source}`, sid);
    await this.redis.expire(callKeys.tracks(call.callId), CALL_TTL_S);
    if (source !== TrackSource.SCREEN_SHARE) return;
    const key = callKeys.call(call.callId);
    const [prev, prevSid] = await this.redis.hmget(key, 'screenSharer', 'screenTrack');
    if (prev === userId && prevSid === sid) return; // duplicate webhook
    await this.redis.hset(key, { screenSharer: userId, screenTrack: sid });
    // One screen share at a time: the new one replaces the old one.
    if (prev && prev !== userId) {
      if (prevSid) await this.livekit.muteTrack(call.room, prev, prevSid).catch(() => undefined);
      await this.records.screenEnded(call.orgId, call.callId, prev);
      this.realtime.toConversation(call.conversationId, 'call:screen', { callId: call.callId, userId: prev, active: false });
    }
    await this.records.screenStarted(call.orgId, call.callId, userId);
    this.realtime.toConversation(call.conversationId, 'call:screen', { callId: call.callId, userId, active: true });
  }

  async onTrackUnpublished(call: SfuCallState, userId: string, source: TrackSource): Promise<void> {
    await this.redis.hdel(callKeys.tracks(call.callId), `${userId}:${source}`);
    if (source === TrackSource.SCREEN_SHARE) await this.screenStopped(call, userId);
  }

  private async screenStopped(call: SfuCallState, userId: string) {
    const key = callKeys.call(call.callId);
    if ((await this.redis.hget(key, 'screenSharer')) !== userId) return;
    await this.redis.hset(key, { screenSharer: '', screenTrack: '' });
    await this.records.screenEnded(call.orgId, call.callId, userId);
    this.realtime.toConversation(call.conversationId, 'call:screen', { callId: call.callId, userId, active: false });
  }

  async onRoomFinished(call: SfuCallState): Promise<void> {
    await this.end(call, 'ended', { roomGone: true });
  }

  // ---------------------------------------------------------------------------
  // recording
  // ---------------------------------------------------------------------------

  /** Worker job: starts the RoomComposite egress (claimed once per call in Redis and Mongo). */
  async startRecording(callId: string) {
    const call = await this.get(callId);
    if (!call || call.recorded !== '1') return;
    const key = LiveKitService.recordingKey(call.orgId, call.callId, new Date(call.startedAt));
    if (!(await this.records.claimRecording(call.orgId, call.callId, key))) return;
    try {
      const egressId = await this.livekit.startRecording(call.room, key);
      // LiveKit holds the request until an Egress node has capacity. If the call ended meanwhile,
      // stop at once: otherwise Egress recreates the room and records nothing.
      if (!(await this.redis.exists(callKeys.call(call.callId)))) {
        await this.livekit.stopRecording(egressId);
        await this.recordingFailed(call.orgId, call.callId, call.conversationId, 'call ended before the recorder started (no Egress capacity)');
        return;
      }
      await this.redis.hset(callKeys.call(call.callId), 'egressId', egressId);
      await this.records.setRecording(call.orgId, call.callId, { egressId });
      this.realtime.toConversation(call.conversationId, 'call:recording', { callId: call.callId, active: true });
    } catch (err) {
      await this.recordingFailed(call.orgId, call.callId, call.conversationId, (err as Error).message);
    }
  }

  /** Marks the recording failed, tells the participants and queues the owner notification. The call goes on. */
  async recordingFailed(orgId: string, callId: string, conversationId: string, error: string) {
    this.logger.error(`recording of call ${callId} (org ${orgId}) failed: ${error}`);
    // Only while the call is live: hset on an ended call would recreate its key without a TTL.
    if (await this.redis.exists(callKeys.call(callId))) {
      await this.redis.hset(callKeys.call(callId), 'egressId', 'failed').catch(() => undefined);
    }
    await this.records.setRecording(orgId, callId, { status: 'failed', error: error.slice(0, 500), endedAt: new Date() });
    this.realtime.toConversation(conversationId, 'call:recording', { callId, active: false });
    const job: RecordingFailedJob = { orgId, callId, conversationId, error: error.slice(0, 500) };
    await this.recordingsQueue.add('recording-failed', job, { jobId: `recording-failed-${callId}`, attempts: 3, removeOnComplete: 1000 });
  }

  /** egress_ended with a file: the worker turns it into a recording FileDoc. */
  async recordingEnded(job: FinalizeRecordingJob) {
    await this.recordingsQueue.add('finalize-recording', job, {
      jobId: `finalize-${job.egressId}`,
      attempts: 8,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }

  // ---------------------------------------------------------------------------
  // end
  // ---------------------------------------------------------------------------

  async end(call: SfuCallState, reason: CallEndedEvent['reason'], opts: { roomGone?: boolean } = {}): Promise<void> {
    const deleted = await this.redis.del(callKeys.call(call.callId));
    if (!deleted) return; // already ended by another replica
    const id = call.callId;
    await delIfEquals(this.redis, callKeys.conv(call.conversationId), id);
    const [members, ringing, seats] = await Promise.all([
      this.redis.smembers(callKeys.members(id)),
      this.redis.smembers(callKeys.ringing(id)),
      this.redis.hkeys(callKeys.seats(id)),
    ]);
    for (const userId of new Set([call.hostId, ...members, ...seats])) await delIfEquals(this.redis, callKeys.busy(userId), id);
    await this.redis.del(callKeys.members(id), callKeys.ringing(id), callKeys.seats(id), callKeys.tracks(id));
    if (!opts.roomGone) {
      await this.livekit.deleteRoom(call.room).catch((err: Error) => this.logger.warn(`deleteRoom ${call.room}: ${err.message}`));
    }
    await this.push(this.pushJob(call, ringing, 'ended'));
    this.realtime.toConversation(call.conversationId, 'call:ended', { callId: id, reason, conversationId: call.conversationId });
    await this.records.finish(call.orgId, id, reason);
  }

  /**
   * A revoked session loses its seat in a live SFU call (single-device policy, admin
   * revoke). Called from AuthHooks.
   */
  async evictSession(userId: string, sessionId: string): Promise<void> {
    const callId = await this.redis.get(callKeys.busy(userId));
    if (!callId) return;
    const call = await this.get(callId);
    if (!call) return;
    if ((await this.redis.hget(callKeys.seats(callId), userId)) !== sessionId) return;
    await this.redis.hdel(callKeys.seats(callId), userId);
    if (this.livekit.enabled) await this.livekit.removeParticipant(call.room, userId).catch(() => false);
    await this.left(call, userId);
    if (call.conversationType === 'direct') await this.end(call, 'ended');
  }
}
