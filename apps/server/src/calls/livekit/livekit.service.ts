import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AccessToken,
  EgressClient,
  EncodedFileOutput,
  EncodedFileType,
  type ParticipantInfo,
  RoomServiceClient,
  S3Upload,
  TrackSource,
  type WebhookEvent,
  WebhookReceiver,
} from 'livekit-server-sdk';
import { ENV, type Env } from '../../config/env.js';

/** A join token is valid this long; LiveKit keeps the session alive after joining. */
export const SFU_TOKEN_TTL_S = 10 * 60;
/** A room with nobody in it closes after this long (then room_finished ends the call). */
export const SFU_EMPTY_TIMEOUT_S = 30;

const ROOM_RE = /^org_([A-Za-z0-9-]{1,64})_call_([A-Za-z0-9-]{1,64})$/;

export interface SfuTokenInput {
  room: string;
  /** userId from the session (architecture rule 1); never chosen by the client */
  identity: string;
  name: string;
  allowVideo: boolean;
  allowScreenShare: boolean;
}

/** Sources a participant may publish, enforced by LiveKit through the token. */
export function publishSources(o: { allowVideo: boolean; allowScreenShare: boolean }): TrackSource[] {
  const sources = [TrackSource.MICROPHONE];
  if (o.allowVideo) sources.push(TrackSource.CAMERA);
  if (o.allowScreenShare) sources.push(TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO);
  return sources;
}

/** LiveKit errors that mean "that room / participant / track is not there". */
export function isNotFound(err: unknown): boolean {
  const e = err as { status?: number; code?: string } | null;
  return e?.status === 404 || e?.code === 'not_found';
}

/**
 * LiveKit SFU access: join tokens, the room service (create/delete rooms, mute, remove)
 * and Egress (recordings). Disabled when LIVEKIT_* is not configured.
 */
@Injectable()
export class LiveKitService {
  private readonly logger = new Logger(LiveKitService.name);
  readonly enabled: boolean;
  readonly egressEnabled: boolean;
  readonly publicUrl: string;
  private readonly rooms: RoomServiceClient | null = null;
  private readonly egress: EgressClient | null = null;
  private readonly receiver: WebhookReceiver | null = null;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.enabled = Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
    this.egressEnabled = this.enabled && env.EGRESS_ENABLED;
    this.publicUrl = env.LIVEKIT_PUBLIC_URL ?? (env.LIVEKIT_URL ?? '').replace(/^http/, 'ws');
    if (!this.enabled) return;
    const host = env.LIVEKIT_URL!;
    this.rooms = new RoomServiceClient(host, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { requestTimeout: 10 });
    this.egress = new EgressClient(host, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { requestTimeout: 15 });
    this.receiver = new WebhookReceiver(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
  }

  static roomName(orgId: string, callId: string): string {
    return `org_${orgId}_call_${callId}`;
  }

  /** Tenancy is in the room name: returns null for rooms we did not create. */
  static parseRoomName(name: string | undefined | null): { orgId: string; callId: string } | null {
    const m = name ? ROOM_RE.exec(name) : null;
    return m ? { orgId: m[1]!, callId: m[2]! } : null;
  }

  static recordingKey(orgId: string, callId: string, at: Date): string {
    const yyyy = at.getUTCFullYear();
    const mm = String(at.getUTCMonth() + 1).padStart(2, '0');
    return `orgs/${orgId}/recordings/${yyyy}/${mm}/${callId}.mp4`;
  }

  private require<T>(client: T | null): T {
    if (!client) throw new Error('LiveKit is not configured');
    return client;
  }

  async token(input: SfuTokenInput): Promise<string> {
    const at = new AccessToken(this.env.LIVEKIT_API_KEY, this.env.LIVEKIT_API_SECRET, {
      identity: input.identity,
      name: input.name,
      ttl: SFU_TOKEN_TTL_S,
    });
    at.addGrant({
      roomJoin: true,
      room: input.room,
      canSubscribe: true,
      canPublish: true,
      canPublishData: true,
      canUpdateOwnMetadata: false,
      canPublishSources: publishSources(input),
    });
    return at.toJwt();
  }

  async createRoom(name: string, maxParticipants: number): Promise<void> {
    await this.require(this.rooms).createRoom({
      name,
      emptyTimeout: SFU_EMPTY_TIMEOUT_S,
      departureTimeout: SFU_EMPTY_TIMEOUT_S,
      maxParticipants,
    });
  }

  /** Ends the room for everyone. Missing rooms are fine (already closed). */
  async deleteRoom(name: string): Promise<void> {
    try {
      await this.require(this.rooms).deleteRoom(name);
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
  }

  /** Returns false when the participant was not in the room. */
  async removeParticipant(room: string, identity: string): Promise<boolean> {
    // Not connected: LiveKit can't route the request (it answers 503), so look first.
    if (!(await this.getParticipant(room, identity))) return false;
    try {
      await this.require(this.rooms).removeParticipant(room, identity);
      return true;
    } catch (err) {
      if (isNotFound(err)) return false;
      throw err;
    }
  }

  async getParticipant(room: string, identity: string): Promise<ParticipantInfo | null> {
    try {
      return await this.require(this.rooms).getParticipant(room, identity);
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  async muteTrack(room: string, identity: string, trackSid: string): Promise<void> {
    await this.require(this.rooms).mutePublishedTrack(room, identity, trackSid, true);
  }

  /** RoomComposite egress (one mixed mp4, speaker layout) written straight to S3. */
  async startRecording(room: string, key: string): Promise<string> {
    const env = this.env;
    const output = new EncodedFileOutput({
      fileType: EncodedFileType.MP4,
      filepath: key,
      output: {
        case: 's3',
        value: new S3Upload({
          accessKey: env.EGRESS_S3_ACCESS_KEY ?? env.S3_ACCESS_KEY,
          secret: env.EGRESS_S3_SECRET_KEY ?? env.S3_SECRET_KEY,
          region: env.EGRESS_S3_REGION ?? env.S3_REGION,
          endpoint: env.EGRESS_S3_ENDPOINT ?? env.S3_ENDPOINT ?? '',
          bucket: env.S3_BUCKET,
          forcePathStyle: env.S3_FORCE_PATH_STYLE,
        }),
      },
    });
    const info = await this.require(this.egress).startRoomCompositeEgress(room, output, { layout: 'speaker' });
    return info.egressId;
  }

  async stopRecording(egressId: string): Promise<void> {
    try {
      await this.require(this.egress).stopEgress(egressId);
    } catch (err) {
      this.logger.warn(`stopEgress ${egressId}: ${(err as Error).message}`);
    }
  }

  /** Verifies the webhook signature (JWT in Authorization with the body's sha256). */
  receiveWebhook(body: string, authorization: string | undefined): Promise<WebhookEvent> {
    return this.require(this.receiver).receive(body, authorization);
  }
}
