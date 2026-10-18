import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { EgressStatus, type WebhookEvent } from 'livekit-server-sdk';
import { REDIS } from '../../infra/tokens.js';
import { CallRecordsService } from '../call-records.service.js';
import { SfuCallsService } from '../sfu-calls.service.js';
import { LiveKitService } from './livekit.service.js';

export interface WebhookResult {
  ok: true;
  duplicate?: boolean;
  ignored?: string;
}

/** Webhook event ids already handled (LiveKit retries deliveries). */
const DEDUPE_TTL_S = 24 * 3600;

/**
 * LiveKit → api webhooks. Any replica may receive them: the handlers only touch Redis and
 * Mongo and are idempotent. Tenancy: the room name carries the org id, and it must match
 * the stored call.
 */
@Injectable()
export class LiveKitWebhookService {
  private readonly logger = new Logger(LiveKitWebhookService.name);

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    private readonly livekit: LiveKitService,
    private readonly sfu: SfuCallsService,
    private readonly records: CallRecordsService,
  ) {}

  async handle(body: string, authorization: string | undefined): Promise<WebhookResult> {
    if (!this.livekit.enabled) throw new ServiceUnavailableException({ message: 'LiveKit is not configured', code: 'SFU_UNAVAILABLE' });
    let event: WebhookEvent;
    try {
      event = await this.livekit.receiveWebhook(body, authorization);
    } catch (err) {
      this.logger.warn(`rejected webhook: ${(err as Error).message}`);
      throw new UnauthorizedException({ message: 'Invalid webhook signature', code: 'INVALID_SIGNATURE' });
    }

    const roomName = event.room?.name || event.egressInfo?.roomName || '';
    const parsed = LiveKitService.parseRoomName(roomName);
    if (!parsed) return { ok: true, ignored: 'foreign-room' };
    const doc = await this.records.findById(parsed.callId);
    if (!doc) return { ok: true, ignored: 'unknown-call' };
    const live = await this.sfu.get(parsed.callId);
    if (doc.orgId !== parsed.orgId || (live && live.orgId !== parsed.orgId)) {
      this.logger.warn(`webhook ${event.event}: room ${roomName} does not match call ${parsed.callId}`);
      throw new ForbiddenException({ message: 'Room does not belong to this call', code: 'TENANT_MISMATCH' });
    }

    const dedupeKey = event.id ? `lkwh:${event.id}` : null;
    if (dedupeKey && !(await this.redis.set(dedupeKey, '1', 'EX', DEDUPE_TTL_S, 'NX'))) return { ok: true, duplicate: true };
    try {
      await this.dispatch(event, parsed.orgId, parsed.callId, doc, live);
    } catch (err) {
      // Let LiveKit's retry process it again.
      if (dedupeKey) await this.redis.del(dedupeKey);
      throw err;
    }
    return { ok: true };
  }

  private async dispatch(
    event: WebhookEvent,
    orgId: string,
    callId: string,
    doc: { conversationId: string; recording?: { egressId?: string | null; key?: string | null } | null },
    live: Awaited<ReturnType<SfuCallsService['get']>>,
  ) {
    const identity = event.participant?.identity ?? '';
    switch (event.event) {
      case 'participant_joined':
        if (live && identity) await this.sfu.onParticipantJoined(live, identity);
        return;
      case 'participant_left':
      case 'participant_connection_aborted':
        if (live && identity) await this.sfu.onParticipantLeft(live, identity);
        return;
      case 'track_published':
        if (live && identity && event.track) await this.sfu.onTrackPublished(live, identity, event.track.source, event.track.sid);
        return;
      case 'track_unpublished':
        if (live && identity && event.track) await this.sfu.onTrackUnpublished(live, identity, event.track.source);
        return;
      case 'room_finished':
        if (live) await this.sfu.onRoomFinished(live);
        return;
      case 'egress_started':
      case 'egress_ended':
        return this.egress(event, orgId, callId, doc);
      default:
        return;
    }
  }

  private async egress(
    event: WebhookEvent,
    orgId: string,
    callId: string,
    doc: { conversationId: string; recording?: { egressId?: string | null; key?: string | null } | null },
  ) {
    const info = event.egressInfo;
    if (!info || !doc.recording) return;
    // Only the egress this call started (egressId is set right after the start call returns).
    if (doc.recording.egressId && doc.recording.egressId !== info.egressId) return;
    if (event.event === 'egress_started') {
      await this.records.setRecording(orgId, callId, { egressId: info.egressId });
      return;
    }
    const file = info.fileResults[0] ?? (info.result.case === 'file' ? info.result.value : undefined);
    const size = file ? Number(file.size) : 0;
    const ok = info.status === EgressStatus.EGRESS_COMPLETE || info.status === EgressStatus.EGRESS_LIMIT_REACHED;
    if (ok && size > 0 && doc.recording.key) {
      await this.sfu.recordingEnded({
        orgId,
        callId,
        egressId: info.egressId,
        key: doc.recording.key,
        size,
        durationSec: Math.round(Number(file!.duration) / 1e9),
      });
    } else {
      await this.sfu.recordingFailed(orgId, callId, doc.conversationId, info.error || `egress ${EgressStatus[info.status]}`);
    }
  }
}
