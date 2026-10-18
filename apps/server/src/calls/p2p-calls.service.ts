import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { createHmac, randomUUID } from 'node:crypto';
import {
  CALL_PROTOCOL_VERSION,
  type CallEndedEvent,
  type CallIcePayload,
  type CallInvitePayload,
  type CallScreenPayload,
  type TurnCredentials,
  rooms,
} from '@messenger/shared';
import { ENV, type Env } from '../config/env.js';
import type { Actor } from '../conversations/actor.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { QUEUES, REDIS } from '../infra/tokens.js';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { callError } from './call-errors.js';
import { CALL_TTL_S, callKeys } from './call-keys.js';
import { CallRecordsService } from './call-records.service.js';

export const RING_TIMEOUT_MS = 45_000;

export interface P2pCallState {
  callId: string;
  orgId: string;
  conversationId: string;
  callerId: string;
  calleeId: string;
  callerSocket: string;
  calleeSocket: string;
  video: string;
  status: 'ringing' | 'active';
  /** caller's offer, kept so a callee woken by push can fetch it */
  sdp: string;
}

const callKey = callKeys.call;
const iceKey = callKeys.ice;
const busyKey = callKeys.busy;
const ringingKey = callKeys.ringingUser;

/**
 * 1:1 WebRTC signaling (the P2P path, unchanged for shipped clients). State lives in Redis
 * so any replica can handle any event (horizontal-scaling rule 1). Signals are routed to
 * socket-id rooms through the adapter. Call history goes to Mongo (CallRecordsService).
 */
@Injectable()
export class P2pCallsService {
  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
    @InjectQueue(QUEUES.calls) private readonly queue: Queue,
    @InjectQueue(QUEUES.push) private readonly pushQueue: Queue,
    private readonly convs: ConversationsService,
    private readonly orgSettings: OrgSettingsService,
    private readonly realtime: RealtimeService,
    private readonly records: CallRecordsService,
  ) {}

  turnCredentials(userId: string): TurnCredentials {
    const ttl = this.env.TURN_TTL_SECONDS;
    const iceServers: TurnCredentials['iceServers'] = [];
    if (this.env.STUN_URLS.length) iceServers.push({ urls: this.env.STUN_URLS });
    if (this.env.TURN_URLS.length && this.env.TURN_SECRET) {
      // coturn "use-auth-secret" (TURN REST API) credentials.
      const username = `${Math.floor(Date.now() / 1000) + ttl}:${userId}`;
      const credential = createHmac('sha1', this.env.TURN_SECRET).update(username).digest('base64');
      iceServers.push({ urls: this.env.TURN_URLS, username, credential });
    }
    return { iceServers, ttlSeconds: ttl };
  }

  async get(callId: string): Promise<P2pCallState | null> {
    const h = await this.redis.hgetall(callKey(callId));
    return h.callId ? (h as unknown as P2pCallState) : null;
  }

  async invite(actor: Actor, socketId: string, p: CallInvitePayload, clientProtocol = 1): Promise<{ callId: string }> {
    const settings = await this.orgSettings.get(actor.orgId);
    if (!settings.allowCalls) throw callError('CALLS_DISABLED');
    if (p.video && !settings.allowVideo) throw callError('VIDEO_DISABLED');
    // Recorded orgs route every call through the SFU: no unrecorded P2P call may start.
    if (settings.recordCalls) {
      throw callError(clientProtocol < CALL_PROTOCOL_VERSION ? 'CLIENT_UPGRADE_REQUIRED' : 'SFU_REQUIRED');
    }
    const { conv } = await this.convs.requireMembership(actor, p.conversationId);
    if (conv.type === 'channel') throw callError('CALLS_NOT_ALLOWED');
    if (conv.type !== 'direct' || !conv.directKey) throw new BadRequestException('Calls are 1:1 only');
    const calleeId = conv.directKey.split(':').find((id) => id !== actor.userId);
    if (!calleeId) throw new BadRequestException('Invalid conversation');

    const callId = randomUUID();
    // Caller must not already be in a call; callee busy => immediate "busy".
    const callerFree = await this.redis.set(busyKey(actor.userId), callId, 'EX', CALL_TTL_S, 'NX');
    if (!callerFree) throw new BadRequestException({ message: 'Already in a call', code: 'ALREADY_IN_CALL' });
    if (await this.redis.exists(busyKey(calleeId))) {
      await this.redis.del(busyKey(actor.userId));
      throw new BadRequestException({ message: 'User is busy', code: 'BUSY' });
    }

    const state: P2pCallState = {
      callId,
      orgId: actor.orgId,
      conversationId: p.conversationId,
      callerId: actor.userId,
      calleeId,
      callerSocket: socketId,
      calleeSocket: '',
      video: p.video ? '1' : '0',
      status: 'ringing',
      sdp: p.sdp,
    };
    await this.redis
      .multi()
      .hset(callKey(callId), state)
      .expire(callKey(callId), CALL_TTL_S)
      .set(ringingKey(calleeId), callId, 'PX', RING_TIMEOUT_MS + 5000)
      .exec();
    await this.records.create({
      callId,
      orgId: actor.orgId,
      conversationId: p.conversationId,
      conversationType: 'direct',
      mode: 'p2p',
      video: p.video,
      startedBy: actor.userId,
      recorded: false,
      startedAt: new Date(),
    });
    await this.queue.add('ring-timeout', { callId }, { delay: RING_TIMEOUT_MS, removeOnComplete: true, removeOnFail: true });

    await this.pushCall(state, 'ringing');
    this.realtime.toOrgUser(actor.orgId, calleeId, 'call:incoming', {
      callId,
      conversationId: p.conversationId,
      fromUserId: actor.userId,
      video: p.video,
      sdp: p.sdp,
      mode: 'p2p',
      recorded: false,
    });
    return { callId };
  }

  async answer(actor: Actor, socketId: string, callId: string, sdp: string): Promise<void> {
    const call = await this.get(callId);
    if (!call || call.calleeId !== actor.userId || call.orgId !== actor.orgId) {
      throw new BadRequestException('Call not found');
    }
    if (call.status !== 'ringing') throw new BadRequestException('Call already answered');
    const claimed = await this.redis.set(busyKey(actor.userId), callId, 'EX', CALL_TTL_S, 'NX');
    if (!claimed && (await this.redis.get(busyKey(actor.userId))) !== callId) {
      throw new BadRequestException({ message: 'Already in a call', code: 'ALREADY_IN_CALL' });
    }
    await this.redis.hset(callKey(callId), { status: 'active', calleeSocket: socketId });
    await this.redis.del(ringingKey(actor.userId));
    await this.records.markAnswered(call.orgId, callId);

    this.realtime.toRooms(call.callerSocket, 'call:answered', { callId, sdp });
    // Other devices of the callee stop ringing.
    this.realtime.toRoomExcept(rooms.orgUser(call.orgId, call.calleeId), socketId, 'call:ended', {
      callId,
      reason: 'answered-elsewhere',
    });
    // Deliver caller ICE candidates gathered before the answer.
    const buffered = await this.redis.lrange(iceKey(callId), 0, -1);
    await this.redis.del(iceKey(callId));
    for (const c of buffered) this.realtime.toRooms(socketId, 'call:ice', { callId, candidate: JSON.parse(c) });
  }

  async ice(actor: Actor, socketId: string, p: CallIcePayload): Promise<void> {
    const call = await this.get(p.callId);
    if (!call || call.orgId !== actor.orgId) return;
    if (actor.userId === call.callerId && socketId === call.callerSocket) {
      if (call.calleeSocket) this.realtime.toRooms(call.calleeSocket, 'call:ice', p);
      else {
        await this.redis.multi().rpush(iceKey(p.callId), JSON.stringify(p.candidate)).expire(iceKey(p.callId), 120).exec();
      }
    } else if (actor.userId === call.calleeId && socketId === call.calleeSocket) {
      this.realtime.toRooms(call.callerSocket, 'call:ice', p);
    }
  }

  /**
   * The sender started/stopped sharing its screen (replaceTrack on its video sender). Relayed
   * to the peer like call:ice. The server can't stop P2P media, only refuse to relay.
   */
  async screen(actor: Actor, socketId: string, p: CallScreenPayload): Promise<void> {
    const call = await this.get(p.callId);
    if (!call || call.orgId !== actor.orgId || call.status !== 'active') throw callError('CALL_NOT_FOUND');
    if (p.active && !(await this.orgSettings.get(actor.orgId)).allowScreenShare) throw callError('SCREEN_SHARE_DISABLED');
    const event = { callId: p.callId, userId: actor.userId, active: p.active };
    if (actor.userId === call.callerId && socketId === call.callerSocket) this.realtime.toRooms(call.calleeSocket, 'call:screen', event);
    else if (actor.userId === call.calleeId && socketId === call.calleeSocket) this.realtime.toRooms(call.callerSocket, 'call:screen', event);
    else throw callError('CALL_NOT_FOUND');
  }

  /** The call currently ringing for this user (mobile apps woken by a push fetch the offer here). */
  async pending(actor: Actor) {
    const callId = await this.redis.get(ringingKey(actor.userId));
    const call = callId ? await this.get(callId) : null;
    if (!call || call.status !== 'ringing' || call.orgId !== actor.orgId || call.calleeId !== actor.userId) return null;
    return {
      callId: call.callId,
      conversationId: call.conversationId,
      fromUserId: call.callerId,
      video: call.video === '1',
      sdp: call.sdp,
    };
  }

  async reject(actor: Actor, call: P2pCallState) {
    if (call.calleeId !== actor.userId) return;
    await this.end(call, 'rejected');
  }

  async hangup(actor: Actor, call: P2pCallState) {
    if (call.callerId !== actor.userId && call.calleeId !== actor.userId) return;
    await this.end(call, 'ended');
  }

  async ringTimeout(call: P2pCallState) {
    if (call.status === 'ringing') await this.end(call, 'timeout');
  }

  /** A participant's socket dropped: end calls bound to that socket. */
  async onSocketGone(call: P2pCallState, socketId: string) {
    if (call.callerSocket === socketId || call.calleeSocket === socketId) await this.end(call, 'failed');
  }

  /** Rings (or stops ringing) the callee's phones through FCM. */
  private async pushCall(call: P2pCallState, state: 'ringing' | 'ended') {
    await this.pushQueue.add(
      'call',
      {
        orgId: call.orgId,
        callId: call.callId,
        calleeId: call.calleeId,
        callerId: call.callerId,
        conversationId: call.conversationId,
        video: call.video === '1',
        state,
      },
      { removeOnComplete: true, removeOnFail: 100, attempts: 2 },
    );
  }

  private async end(call: P2pCallState, reason: CallEndedEvent['reason']) {
    const deleted = await this.redis.del(callKey(call.callId));
    if (!deleted) return; // already ended by another replica
    await this.redis.del(iceKey(call.callId));
    if ((await this.redis.get(ringingKey(call.calleeId))) === call.callId) await this.redis.del(ringingKey(call.calleeId));
    for (const userId of [call.callerId, call.calleeId]) {
      // Only clear the busy flag if it still points at this call.
      const current = await this.redis.get(busyKey(userId));
      if (current === call.callId) await this.redis.del(busyKey(userId));
    }
    if (call.status === 'ringing') await this.pushCall(call, 'ended');
    const event = { callId: call.callId, reason };
    this.realtime.toOrgUser(call.orgId, call.callerId, 'call:ended', event);
    this.realtime.toOrgUser(call.orgId, call.calleeId, 'call:ended', event);
    await this.records.finish(call.orgId, call.callId, reason);
  }
}
