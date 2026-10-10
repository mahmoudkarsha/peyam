import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import type { Job, Queue } from 'bullmq';
import type { Model } from 'mongoose';
import webpush from 'web-push';
import { AuthDbService } from '../auth/auth-db.service.js';
import { CallsService } from '../calls/calls.service.js';
import { ENV, type Env } from '../config/env.js';
import type { PushJob } from '../conversations/messages.service.js';
import {
  type ConversationDoc,
  type ConversationMemberDoc,
  type FileDoc,
  MODELS,
  type MessageDoc,
  type PushSubscriptionDoc,
  type DeviceTokenDoc,
} from '../db/schemas.js';
import { FcmService, type FcmPayload } from '../infra/fcm.service.js';
import { MailService, type MailMessage } from '../infra/mail.service.js';
import { StorageService } from '../infra/storage.service.js';
import { QUEUES } from '../infra/tokens.js';
import { MemberProfilesService } from '../orgs/member-profiles.service.js';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { PresenceService } from '../presence/presence.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';

@Processor(QUEUES.mail, { concurrency: 5 })
export class MailProcessor extends WorkerHost {
  private readonly mail: MailService;
  constructor(@Inject(ENV) env: Env) {
    super();
    this.mail = new MailService(env);
  }

  async process(job: Job<MailMessage>) {
    await this.mail.send(job.data);
  }
}

/** Push job for an incoming/ended call (mobile phones ring via FCM). */
export interface CallPushJob {
  orgId: string;
  callId: string;
  calleeId: string;
  callerId: string;
  conversationId: string;
  video: boolean;
  state: 'ringing' | 'ended';
}

/**
 * Notifications for members with no live socket: Web Push (browsers) and FCM (mobile apps).
 * Calls always push to the callee's phones (high priority, short TTL) so they ring.
 */
@Processor(QUEUES.push, { concurrency: 10 })
export class PushProcessor extends WorkerHost {
  private readonly logger = new Logger(PushProcessor.name);
  private readonly webPushEnabled: boolean;

  constructor(
    @Inject(ENV) env: Env,
    @InjectModel(MODELS.Message) private readonly messages: Model<MessageDoc>,
    @InjectModel(MODELS.Conversation) private readonly conversations: Model<ConversationDoc>,
    @InjectModel(MODELS.ConversationMember) private readonly members: Model<ConversationMemberDoc>,
    @InjectModel(MODELS.PushSubscription) private readonly subs: Model<PushSubscriptionDoc>,
    @InjectModel(MODELS.DeviceToken) private readonly devices: Model<DeviceTokenDoc>,
    private readonly presence: PresenceService,
    private readonly authDb: AuthDbService,
    private readonly fcm: FcmService,
  ) {
    super();
    this.webPushEnabled = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
    if (this.webPushEnabled) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  }

  async process(job: Job<PushJob | CallPushJob>) {
    if (job.name === 'call') return this.call(job.data as CallPushJob);
    return this.message(job.data as PushJob);
  }

  private async message({ orgId, conversationId, messageId }: PushJob) {
    if (!this.webPushEnabled && !this.fcm.enabled) return;
    const [msg, conv] = await Promise.all([
      this.messages.findOne({ _id: messageId, orgId }).lean(),
      this.conversations.findOne({ _id: conversationId, orgId }).lean(),
    ]);
    if (!msg || !conv || msg.deletedAt) return;

    const recipients = (await this.members.find({ orgId, conversationId }, { userId: 1 }).lean())
      .map((m) => m.userId)
      .filter((id) => id !== msg.senderId);
    const status = await this.presence.status(recipients);
    const offline = status.filter((s) => !s.online).map((s) => s.userId);
    if (offline.length === 0) return;

    const sender = await this.authDb.findUser(msg.senderId);
    const title = conv.type === 'direct' ? (sender?.name ?? 'Messenger') : `${conv.name ?? 'Group'}: ${sender?.name ?? ''}`;
    const body =
      msg.type === 'text' ? (msg.text ?? '').slice(0, 140) : msg.type === 'like' ? '👍' : '📎 ' + (msg.file?.name ?? '');

    await Promise.all([
      this.webPushEnabled ? this.webPush(offline, { title, body, tag: conversationId, data: { orgId, conversationId } }) : null,
      this.fcm.enabled
        ? this.mobilePush(offline, {
            notification: { title, body },
            data: { type: 'message', orgId, conversationId, messageId },
            tag: conversationId,
          })
        : null,
    ]);
  }

  private async call(j: CallPushJob) {
    if (!this.fcm.enabled) return;
    const caller = await this.authDb.findUser(j.callerId);
    await this.mobilePush([j.calleeId], {
      data: {
        type: j.state === 'ringing' ? 'call' : 'call-ended',
        orgId: j.orgId,
        callId: j.callId,
        conversationId: j.conversationId,
        callerId: j.callerId,
        callerName: caller?.name ?? '',
        video: j.video ? '1' : '0',
      },
      tag: `call-${j.callId}`,
      highPriority: true,
      ttlSeconds: 45,
    });
  }

  private async webPush(userIds: string[], payload: { title: string; body: string; tag: string; data: Record<string, string> }) {
    const subs = await this.subs.find({ userId: { $in: userIds } }).lean();
    const json = JSON.stringify(payload);
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, json, { TTL: 3600 });
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await this.subs.deleteOne({ endpoint: s.endpoint });
          else this.logger.warn(`web push failed (${code}): ${(err as Error).message}`);
        }
      }),
    );
  }

  private async mobilePush(userIds: string[], payload: FcmPayload) {
    const devices = await this.devices.find({ userId: { $in: userIds } }, { token: 1 }).lean();
    const invalid = await this.fcm.send(devices.map((d) => d.token), payload);
    if (invalid.length) await this.devices.deleteMany({ token: { $in: invalid } });
  }
}

@Processor(QUEUES.calls, { concurrency: 10 })
export class CallsProcessor extends WorkerHost {
  constructor(private readonly calls: CallsService) {
    super();
  }

  async process(job: Job<{ callId: string }>) {
    if (job.name === 'ring-timeout') await this.calls.ringTimeout(job.data.callId);
  }
}

/**
 * Scheduled/background maintenance. Repeatable jobs are de-duplicated by BullMQ, so any
 * number of worker replicas can run (horizontal-scaling rule 4).
 */
@Processor(QUEUES.maintenance, { concurrency: 2 })
export class MaintenanceProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(
    @InjectQueue(QUEUES.maintenance) private readonly queue: Queue,
    @InjectModel(MODELS.Conversation) private readonly conversations: Model<ConversationDoc>,
    @InjectModel(MODELS.ConversationMember) private readonly members: Model<ConversationMemberDoc>,
    @InjectModel(MODELS.Message) private readonly messages: Model<MessageDoc>,
    @InjectModel(MODELS.File) private readonly files: Model<FileDoc>,
    private readonly presence: PresenceService,
    private readonly realtime: RealtimeService,
    private readonly authDb: AuthDbService,
    private readonly profiles: MemberProfilesService,
    private readonly orgSettings: OrgSettingsService,
    private readonly storage: StorageService,
  ) {
    super();
  }

  async onApplicationBootstrap() {
    await this.queue.upsertJobScheduler('presence-sweep', { every: 30_000 }, { name: 'presence-sweep' });
  }

  async process(job: Job) {
    if (job.name === 'presence-sweep') return this.sweepPresence();
    if (job.name === 'purge-org') return this.purgeOrg((job.data as { orgId: string }).orgId);
  }

  /** Users whose node died without a clean disconnect are marked offline. */
  private async sweepPresence() {
    const gone = await this.presence.sweepExpired();
    for (const { userId, lastSeen } of gone) {
      const memberships = await this.authDb.listUserMemberships(userId);
      const orgIds = memberships.map((m) => m.organizationId);
      for (const orgId of orgIds) this.realtime.toOrg(orgId, 'presence', { userId, online: false, lastSeen });
      await this.profiles.setLastSeen(userId, orgIds, new Date(lastSeen));
    }
  }

  private async purgeOrg(orgId: string) {
    const files = await this.files.find({ orgId }, { key: 1 }).lean();
    for (const f of files) await this.storage.delete(f.key).catch(() => undefined);
    await Promise.all([
      this.files.deleteMany({ orgId }),
      this.messages.deleteMany({ orgId }),
      this.members.deleteMany({ orgId }),
      this.conversations.deleteMany({ orgId }),
    ]);
    await this.orgSettings.remove(orgId);
    this.logger.log(`Purged org ${orgId} (${files.length} files)`);
  }
}
