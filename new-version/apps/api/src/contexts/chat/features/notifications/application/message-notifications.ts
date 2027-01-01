import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import type { Locale } from "@/shared/languages/locale.js";
import { type MessageNotice, MessageNotices } from "../../messages/index.js";
import { ATTACHMENTS } from "../domain/notice-texts.js";
import type { PushNotice } from "../domain/push-notice.js";
import { inSeconds, isOver, NoticeJobs, type Part } from "./notice-jobs.js";
import { Notifier } from "./notifier.js";
import { OnlinePeople } from "./ports/online-people.js";
import { PushChannels } from "./push-channels.js";

/** The job that tells people who are offline of a message. Its subject is the message. */
export const NOTIFY_OF_MESSAGE = "notify-of-message";

const LIVES_SECONDS = 60 * 60;
/** So many people in one job. */
const AT_ONCE = 100;

/** Tells people who aren't connected that somebody wrote to them. */
@Injectable()
export class MessageNotifications {
  private readonly platformName: string;

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly notices: MessageNotices,
    private readonly online: OnlinePeople,
    private readonly notifier: Notifier,
    private readonly channels: PushChannels,
    private readonly jobs: NoticeJobs,
    config: ConfigService<Env, true>,
  ) {
    this.platformName = config.get("PLATFORM_NAME", { infer: true });
  }

  /** Inside the transaction of the event. Without any way to browsers and phones, there is nothing to do. */
  async plan(organizationId: string, messageId: string): Promise<void> {
    if (this.channels.platforms.length === 0) return;
    await this.jobs.start(organizationId, {
      name: NOTIFY_OF_MESSAGE,
      subject: messageId,
      data: { until: inSeconds(LIVES_SECONDS) },
    });
  }

  /**
   * One part of the people. Everything is asked again each time: whoever left the conversation meanwhile, came after the message, has read it
   * or is connected gets nothing, and neither does anybody when it was deleted.
   */
  async send(
    organizationId: string,
    messageId: string,
    data: Part,
  ): Promise<void> {
    if (isOver(data)) return;
    const notice = await this.notices.of(organizationId, messageId);
    if (notice === undefined || notice.type === "CALL") return;
    const { userIds, next } = await this.notices.recipients(
      organizationId,
      messageId,
      {
        ...(data.after !== undefined && { after: data.after }),
        limit: AT_ONCE,
      },
    );
    const failed = await this.notifier.send({
      organizationId,
      userIds: await this.online.offlineAmong(organizationId, userIds),
      platforms: this.channels.platforms,
      only: data.only,
      compose: (locale) => ({
        data: {
          type: "MESSAGE_CREATED",
          organizationId,
          conversationId: notice.conversationId,
          messageId,
        },
        shown: shownOf(notice, locale, this.platformName),
        tag: `conversation-${notice.conversationId}`,
        until: new Date(data.until),
        isUrgent: false,
      }),
    });
    const job = { name: NOTIFY_OF_MESSAGE, subject: messageId, data };
    await this.jobs.again(organizationId, job, failed);
    await this.jobs.goOn(organizationId, job, next);
  }
}

/** The title is who wrote, and where. The name of the platform is there only when the writer has none any more. */
function shownOf(
  notice: MessageNotice,
  locale: Locale,
  platformName: string,
): NonNullable<PushNotice["shown"]> {
  const { conversationName, sender, type, text, fileName } = notice;
  const writer = sender.name === "" ? platformName : sender.name;
  const title =
    conversationName === undefined ? writer : `${conversationName}: ${writer}`;
  if (type === "LIKE") return { title, body: "👍" };
  if (type === "TEXT" || type === "CALL") return { title, body: text ?? "" };
  return { title, body: `📎 ${text ?? fileName ?? ATTACHMENTS[type][locale]}` };
}
