import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { personIn } from "../../../shared/person.js";
import { ChatPeople, ConversationAccess } from "../../conversations/index.js";
import {
  inSeconds,
  isOver,
  type NoticeJob,
  NoticeJobs,
  type Part,
} from "./notice-jobs.js";
import { CALL } from "../domain/notice-texts.js";
import { Notifier } from "./notifier.js";
import { OnlinePeople } from "./ports/online-people.js";
import { PushChannels } from "./push-channels.js";

/** The job that lets phones ring. The subject of all three jobs is the call. Those that wake a phone have a queue of their own, so that no large group is before them. */
export const RING_PHONES = "ring-phones";
/** The job that ends the ringing of phones. `stop-ringing` is the one of the area `calls`, for the call itself. */
export const STOP_PHONES = "stop-phones";
/** The job that tells of a call for which nothing rings. */
export const NOTIFY_OF_CALL = "notify-of-call";

const RINGS_SECONDS = 45;
const STARTED_LIVES_SECONDS = 10 * 60;
/** So many people in one job. A call rings for at most 15. */
const AT_ONCE = 100;

/** A call, as far as a notification has to know it. */
export interface NotifiedCall {
  readonly callId: string;
  readonly conversationId: string;
  readonly callerUserId: string;
}

/** What a phone needs to ring. */
export interface RingingCall extends NotifiedCall {
  readonly route: "DIRECT" | "MEDIA_SERVER";
  readonly video: boolean;
  readonly recorded: boolean;
}

/** What the jobs carry: IDs, and how the call is made. Names are looked up when it is sent. */
export type RingJob = Part &
  Omit<RingingCall, "callId"> & { readonly userIds: readonly string[] };
/** Whose phones stop. */
export type StopJob = Part & { readonly userIds: readonly string[] };
/** The people are read from the conversation. */
export type StartedJob = Part & Omit<NotifiedCall, "callId">;

/**
 * Notifications of calls, for the area `calls`. The first three are called in its transaction, and the work is done by a job. Without
 * Firebase, no phone rings that isn't connected.
 */
@Injectable()
export class CallNotifications {
  private readonly platformName: string;

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly online: OnlinePeople,
    private readonly notifier: Notifier,
    private readonly channels: PushChannels,
    private readonly jobs: NoticeJobs,
    private readonly uow: UnitOfWork,
    config: ConfigService<Env, true>,
  ) {
    this.platformName = config.get("PLATFORM_NAME", { infer: true });
  }

  /** Lets the phones of these people ring, also of those who are connected: their phone may be asleep. It lives for 45 seconds. */
  async ring(
    organizationId: string,
    { callId, ...call }: RingingCall,
    userIds: readonly string[],
  ): Promise<void> {
    if (!this.channels.hasPhones || userIds.length === 0) return;
    await this.jobs.start(organizationId, {
      name: RING_PHONES,
      subject: callId,
      data: {
        ...call,
        userIds,
        until: inSeconds(RINGS_SECONDS),
      } satisfies RingJob,
    });
  }

  /** The phones of these people stop: the call was answered, refused, or is over. */
  async stopRinging(
    organizationId: string,
    callId: string,
    userIds: readonly string[],
  ): Promise<void> {
    if (!this.channels.hasPhones || userIds.length === 0) return;
    await this.jobs.start(organizationId, {
      name: STOP_PHONES,
      subject: callId,
      data: { userIds, until: inSeconds(RINGS_SECONDS) } satisfies StopJob,
    });
  }

  /** A call for which nobody's phone rings has started in a large group. Everybody in it who isn't connected gets a normal notification. */
  async tellStarted(
    organizationId: string,
    { callId, conversationId, callerUserId }: NotifiedCall,
  ): Promise<void> {
    if (this.channels.platforms.length === 0) return;
    await this.jobs.start(organizationId, {
      name: NOTIFY_OF_CALL,
      subject: callId,
      data: {
        conversationId,
        callerUserId,
        until: inSeconds(STARTED_LIVES_SECONDS),
      } satisfies StartedJob,
    });
  }

  /** The job {@link RING_PHONES}. */
  async sendRinging(
    organizationId: string,
    callId: string,
    data: RingJob,
  ): Promise<void> {
    if (isOver(data)) return;
    const { conversationId, callerUserId, route, video, recorded } = data;
    const { userIds, callerName } = await this.uow.runFor(
      organizationId,
      async () => ({
        userIds: await this.stillIn(conversationId, data.userIds),
        callerName: await this.nameOf(organizationId, callerUserId),
      }),
    );
    const failed = await this.notifier.send({
      organizationId,
      userIds,
      platforms: this.channels.phonePlatforms,
      only: data.only,
      compose: (locale) => ({
        shownOnIphone: {
          title: callerName === "" ? this.platformName : callerName,
          body: `📞 ${CALL[locale]}`,
        },
        data: {
          type: "CALL_RINGING",
          organizationId,
          conversationId,
          callId,
          route,
          video,
          recorded,
          callerName,
        },
        ...urgent(callId, data),
      }),
    });
    await this.repeat(organizationId, RING_PHONES, { callId, data }, failed);
  }

  /** The job {@link STOP_PHONES}. */
  async sendStop(
    organizationId: string,
    callId: string,
    data: StopJob,
  ): Promise<void> {
    if (isOver(data)) return;
    const failed = await this.notifier.send({
      organizationId,
      userIds: data.userIds,
      platforms: this.channels.phonePlatforms,
      only: data.only,
      compose: () => ({
        data: { type: "CALL_ENDED", callId },
        ...urgent(callId, data),
      }),
    });
    await this.repeat(organizationId, STOP_PHONES, { callId, data }, failed);
  }

  /** The job {@link NOTIFY_OF_CALL}: one part of the people who are in the conversation now. */
  async sendStarted(
    organizationId: string,
    callId: string,
    data: StartedJob,
  ): Promise<void> {
    if (isOver(data)) return;
    const { conversationId, callerUserId, after } = data;
    const found = await this.uow.runFor(organizationId, async () => {
      const place = await this.access.placeOf(conversationId);
      if (place === undefined) return undefined;
      const members = await this.access.members(conversationId, {
        after,
        limit: AT_ONCE,
      });
      const callerName = await this.nameOf(organizationId, callerUserId);
      return { place, callerName, ids: members.map(({ userId }) => userId) };
    });
    if (found === undefined) return;
    const { place, callerName, ids } = found;
    const others = ids.filter((id) => id !== callerUserId);
    const failed = await this.notifier.send({
      organizationId,
      userIds: await this.online.offlineAmong(organizationId, others),
      platforms: this.channels.platforms,
      only: data.only,
      compose: () => ({
        data: { type: "CALL_STARTED", organizationId, conversationId, callId },
        shown: {
          title: place.name ?? this.platformName,
          body: `📞 ${callerName}`.trim(),
        },
        tag: `call-${callId}`,
        until: new Date(data.until),
        isUrgent: false,
      }),
    });
    const job = { name: NOTIFY_OF_CALL, subject: callId, data };
    await this.jobs.again(organizationId, job, failed);
    await this.jobs.goOn(
      organizationId,
      job,
      ids.length === AT_ONCE ? ids.at(-1) : undefined,
    );
  }

  private async repeat(
    organizationId: string,
    name: string,
    { callId, data }: { readonly callId: string; readonly data: Part },
    failed: readonly string[],
  ): Promise<void> {
    const job: NoticeJob = { name, subject: callId, data };
    await this.jobs.again(organizationId, job, failed, { isCall: true });
  }

  /** Who of them wasn't taken out of the conversation since it began to ring. */
  private async stillIn(
    conversationId: string,
    userIds: readonly string[],
  ): Promise<string[]> {
    const left: string[] = [];
    for (const userId of userIds)
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection, and a call rings for few people
      if ((await this.access.member(conversationId, userId)) !== undefined)
        left.push(userId);
    return left;
  }

  /** Empty when the account was erased: the app shows its own text. */
  private async nameOf(
    organizationId: string,
    userId: string,
  ): Promise<string> {
    return personIn(await this.people.of(organizationId, [userId]), userId)
      .name;
  }
}

const urgent = (callId: string, { until }: Part) => ({
  tag: `call-${callId}`,
  until: new Date(until),
  isUrgent: true,
});
