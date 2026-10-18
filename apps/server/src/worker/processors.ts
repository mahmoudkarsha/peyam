import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import type { Job, Queue } from 'bullmq';
import type { Model } from 'mongoose';
import webpush from 'web-push';
import { hasOrgRole } from '../auth/access.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import { CallsService } from '../calls/calls.service.js';
import type { RecordingNoticeJob } from '../calls/recording-settings.service.js';
import { RecordingsService } from '../calls/recordings.service.js';
import { type FinalizeRecordingJob, type RecordingFailedJob, SfuCallsService, type SfuCallPushJob } from '../calls/sfu-calls.service.js';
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
import { renderMail, templateText } from '../infra/mail-templates.js';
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

  async process(job: Job<PushJob | CallPushJob | SfuCallPushJob>) {
    if (job.name === 'call') return this.call(job.data as CallPushJob);
    if (job.name === 'sfu-call') return this.sfuCall(job.data as SfuCallPushJob);
    return this.message(job.data as PushJob);
  }

  /**
   * SFU calls. Rings use type 'sfu-call' (shipped apps only know 'call' = P2P, so they ignore
   * it); 'call-ended' stops the ring; 'call-started' is a normal notification for big groups.
   */
  private async sfuCall(j: SfuCallPushJob) {
    const caller = await this.authDb.findUser(j.callerId);
    const data = {
      orgId: j.orgId,
      callId: j.callId,
      conversationId: j.conversationId,
      callerId: j.callerId,
      callerName: caller?.name ?? '',
      video: j.video ? '1' : '0',
      recorded: j.recorded ? '1' : '0',
      mode: 'sfu',
    };
    if (j.state !== 'started') {
      if (!this.fcm.enabled) return;
      await this.mobilePush(j.userIds, {
        data: { ...data, type: j.state === 'ringing' ? 'sfu-call' : 'call-ended' },
        tag: `call-${j.callId}`,
        highPriority: true,
        ttlSeconds: 45,
      });
      return;
    }
    if (!this.webPushEnabled && !this.fcm.enabled) return;
    const status = await this.presence.status(j.userIds);
    const offline = status.filter((s) => !s.online).map((s) => s.userId);
    if (offline.length === 0) return;
    const conv = await this.conversations.findOne({ _id: j.conversationId, orgId: j.orgId }, { name: 1 }).lean();
    const title = conv?.name ?? 'Messenger';
    const body = `\u{1F4DE} ${caller?.name ?? ''}`;
    await Promise.all([
      this.webPushEnabled
        ? this.webPush(offline, { title, body, tag: `call-${j.callId}`, data: { orgId: j.orgId, conversationId: j.conversationId } })
        : null,
      this.fcm.enabled
        ? this.mobilePush(offline, { notification: { title, body }, data: { ...data, type: 'call-started' }, tag: `call-${j.callId}`, ttlSeconds: 600 })
        : null,
    ]);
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

/**
 * Call recordings: starting Egress for a call, the member alert when recording is turned
 * on/off (emails in batches through the mail queue + a normal push), finalizing an egress file into a recording, and
 * telling the owners when a recording failed.
 */
@Processor(QUEUES.recordings, { concurrency: 4 })
export class RecordingsProcessor extends WorkerHost {
  private readonly logger = new Logger(RecordingsProcessor.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @InjectQueue(QUEUES.mail) private readonly mailQueue: Queue<MailMessage>,
    @InjectModel(MODELS.DeviceToken) private readonly devices: Model<DeviceTokenDoc>,
    private readonly authDb: AuthDbService,
    private readonly orgSettings: OrgSettingsService,
    private readonly recordings: RecordingsService,
    private readonly sfu: SfuCallsService,
    private readonly realtime: RealtimeService,
    private readonly fcm: FcmService,
  ) {
    super();
  }

  async process(job: Job) {
    if (job.name === 'recording-notice') return this.notice(job.data as RecordingNoticeJob);
    if (job.name === 'start-recording') return this.sfu.startRecording((job.data as { callId: string }).callId);
    if (job.name === 'finalize-recording') return this.recordings.finalize(job.data as FinalizeRecordingJob);
    if (job.name === 'recording-failed') return this.failed(job.data as RecordingFailedJob);
  }

  private async mailBulk(messages: { msg: MailMessage; jobId: string }[]) {
    if (messages.length === 0) return;
    await this.mailQueue.addBulk(
      messages.map(({ msg, jobId }) => ({
        name: 'send',
        data: msg,
        opts: { jobId, attempts: 8, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 },
      })),
    );
  }

  private async notice(j: RecordingNoticeJob) {
    const current = await this.orgSettings.get(j.orgId);
    if (current.recordCallsChangedAt !== j.changedAt) return; // superseded by a newer change
    const org = await this.authDb.findOrg(j.orgId);
    if (!org) return;
    const template = j.recordCalls ? 'recordingOn' : 'recordingOff';
    const stamp = Date.parse(j.changedAt);
    const members = await this.authDb.listMembers(j.orgId);
    let sent = 0;
    for (let i = 0; i < members.length; i += 100) {
      const users = await this.authDb.findUsers(members.slice(i, i + 100).map((m) => m.userId));
      // jobId de-duplicates per member if this job is retried.
      await this.mailBulk(
        users
          .filter((u) => u.email)
          .map((u) => ({
            msg: renderMail(template, u.locale ?? undefined, u.email, { url: this.env.APP_URL, org: org.name }),
            jobId: `recnotice-${j.orgId}-${stamp}-${u.id}`,
          })),
      );
      sent += users.length;
      if (!this.fcm.enabled) continue;
      const byLocale = new Map<string, string[]>();
      for (const u of users) byLocale.set(u.locale ?? 'en', [...(byLocale.get(u.locale ?? 'en') ?? []), u.id]);
      for (const [locale, ids] of byLocale) {
        const devices = await this.devices.find({ userId: { $in: ids } }, { token: 1 }).lean();
        const invalid = await this.fcm.send(
          devices.map((d) => d.token),
          {
            notification: templateText(template, locale, { org: org.name }),
            data: { type: 'recording-notice', orgId: j.orgId, recordCalls: j.recordCalls ? '1' : '0', changedAt: j.changedAt },
            tag: `recording-notice-${j.orgId}`,
          },
        );
        if (invalid.length) await this.devices.deleteMany({ token: { $in: invalid } });
      }
    }
    this.logger.log(`recording notice (${template}) queued for ${sent} member(s) of org ${j.orgId}`);
  }

  private async failed(j: RecordingFailedJob) {
    const owners = (await this.authDb.listMembers(j.orgId)).filter((m) => hasOrgRole(m.role, ['owner']));
    const org = await this.authDb.findOrg(j.orgId);
    for (const o of owners) {
      this.realtime.toOrgUser(j.orgId, o.userId, 'call:recording-failed', { callId: j.callId, conversationId: j.conversationId });
    }
    const users = await this.authDb.findUsers(owners.map((o) => o.userId));
    await this.mailBulk(
      users.map((u) => ({
        msg: renderMail('recordingFailed', u.locale ?? undefined, u.email, { url: `${this.env.APP_URL}/admin/recordings`, org: org?.name ?? '' }),
        jobId: `recfailed-${j.callId}-${u.id}`,
      })),
    );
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
    private readonly recordings: RecordingsService,
  ) {
    super();
  }

  async onApplicationBootstrap() {
    await this.queue.upsertJobScheduler('presence-sweep', { every: 30_000 }, { name: 'presence-sweep' });
    await this.queue.upsertJobScheduler('recording-retention', { every: 24 * 3600 * 1000 }, { name: 'recording-retention' });
  }

  async process(job: Job) {
    if (job.name === 'presence-sweep') return this.sweepPresence();
    if (job.name === 'purge-org') return this.purgeOrg((job.data as { orgId: string }).orgId);
    if (job.name === 'recording-retention') return this.recordingRetention();
  }

  /** Deletes recordings older than each org's recordingRetentionDays. */
  private async recordingRetention() {
    for (const { orgId, days } of await this.orgSettings.listRetention()) {
      const n = await this.recordings.expireOlderThan(orgId, days);
      if (n) this.logger.log(`Retention: deleted ${n} recording(s) of org ${orgId} older than ${days} days`);
    }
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
    await this.recordings.purgeOrg(orgId);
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
