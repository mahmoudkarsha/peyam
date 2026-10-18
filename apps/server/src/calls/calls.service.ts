import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type {
  CallIcePayload,
  CallInvitePayload,
  CallJoinResponse,
  CallScreenPayload,
  CallStartPayload,
  ConversationType,
} from '@messenger/shared';
import type { Actor } from '../conversations/actor.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { REDIS } from '../infra/tokens.js';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { callError } from './call-errors.js';
import { callKeys } from './call-keys.js';
import { selectCallPath } from './call-policy.js';
import { LiveKitService } from './livekit/livekit.service.js';
import { P2pCallsService, type P2pCallState } from './p2p-calls.service.js';
import { SfuCallsService, type SfuCallState, type SfuSession } from './sfu-calls.service.js';

export interface CallClient extends SfuSession {
  /** CALL_PROTOCOL_VERSION of the client (1 = shipped P2P-only apps) */
  protocol: number;
}

/**
 * Entry point for calls: picks the media path at start (selectCallPath) and routes later
 * events to the P2P or SFU implementation by the call's stored mode.
 */
@Injectable()
export class CallsService {
  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    private readonly p2p: P2pCallsService,
    private readonly sfu: SfuCallsService,
    private readonly livekit: LiveKitService,
    private readonly convs: ConversationsService,
    private readonly orgSettings: OrgSettingsService,
  ) {}

  private async load(callId: string): Promise<{ p2p: P2pCallState } | { sfu: SfuCallState } | null> {
    const h = await this.redis.hgetall(callKeys.call(callId));
    if (!h.callId) return null;
    return h.mode === 'sfu' ? { sfu: h as unknown as SfuCallState } : { p2p: h as unknown as P2pCallState };
  }

  turnCredentials(userId: string) {
    return this.p2p.turnCredentials(userId);
  }

  pending(actor: Actor) {
    return this.p2p.pending(actor);
  }

  active(actor: Actor) {
    return this.sfu.active(actor);
  }

  /** call:start. For 'p2p' the client continues with call:invite (its SDP offer). */
  async start(actor: Actor, client: CallClient, p: CallStartPayload): Promise<CallJoinResponse> {
    const settings = await this.orgSettings.get(actor.orgId);
    let conv;
    try {
      conv = (await this.convs.requireMembership(actor, p.conversationId)).conv;
    } catch (err) {
      if (err instanceof NotFoundException) throw callError('CALL_NOT_FOUND');
      throw err;
    }
    const path = selectCallPath({
      settings,
      conversationType: conv.type as ConversationType,
      video: p.video,
      sfuAvailable: this.livekit.enabled,
      egressAvailable: this.livekit.egressEnabled,
      clientProtocol: client.protocol,
    });
    if (!path.ok) throw callError(path.code);
    if (path.mode === 'p2p') {
      return { callId: '', conversationId: p.conversationId, mode: 'p2p', video: p.video, recorded: false, sfu: null };
    }
    return this.sfu.start(actor, client, conv, p.video, settings);
  }

  /** call:join or POST /calls/:id/join (SFU calls only). */
  async join(actor: Actor, client: CallClient, callId: string): Promise<CallJoinResponse> {
    const c = await this.load(callId);
    if (!c || !('sfu' in c) || c.sfu.orgId !== actor.orgId) throw callError('CALL_NOT_FOUND');
    if (client.protocol < 2) throw callError('CLIENT_UPGRADE_REQUIRED');
    if (!this.livekit.enabled) throw callError('SFU_UNAVAILABLE');
    return this.sfu.join(actor, client, callId);
  }

  invite(actor: Actor, socketId: string, p: CallInvitePayload, protocol: number) {
    return this.p2p.invite(actor, socketId, p, protocol);
  }

  answer(actor: Actor, socketId: string, callId: string, sdp: string) {
    return this.p2p.answer(actor, socketId, callId, sdp);
  }

  ice(actor: Actor, socketId: string, p: CallIcePayload) {
    return this.p2p.ice(actor, socketId, p);
  }

  /** P2P only: on SFU calls screen shares are LiveKit tracks (see the webhooks). */
  async screen(actor: Actor, socketId: string, p: CallScreenPayload) {
    const c = await this.load(p.callId);
    if (!c || !('p2p' in c)) throw callError('CALL_NOT_FOUND');
    return this.p2p.screen(actor, socketId, p);
  }

  async reject(actor: Actor, callId: string) {
    const c = await this.load(callId);
    if (!c) return;
    if ('sfu' in c) await this.sfu.reject(actor, c.sfu);
    else await this.p2p.reject(actor, c.p2p);
  }

  async hangup(actor: Actor, callId: string) {
    const c = await this.load(callId);
    if (!c) return;
    if ('sfu' in c) await this.sfu.hangup(actor, c.sfu);
    else await this.p2p.hangup(actor, c.p2p);
  }

  async ringTimeout(callId: string) {
    const c = await this.load(callId);
    if (!c) return;
    if ('sfu' in c) await this.sfu.ringTimeout(c.sfu);
    else await this.p2p.ringTimeout(c.p2p);
  }

  /** A socket dropped. P2P calls bound to it end; SFU calls rely on LiveKit's own detection. */
  async onSocketGone(userId: string, socketId: string) {
    const callId = await this.redis.get(callKeys.busy(userId));
    if (!callId) return;
    const c = await this.load(callId);
    if (!c) {
      await this.redis.del(callKeys.busy(userId));
      return;
    }
    if ('p2p' in c) await this.p2p.onSocketGone(c.p2p, socketId);
  }
}
