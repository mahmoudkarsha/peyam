import { Injectable } from "@nestjs/common";
import { RecordingSwitched } from "@/contexts/organizations/index.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { MessageSent } from "../../../../../shared/integration-events.js";
import { MessageNotifications } from "../../../application/message-notifications.js";
import { RecordingNotifications } from "../../../application/recording-notifications.js";

/** What people who aren't looking are told. Each event only starts a job. */
@Injectable()
export class NoticeListener {
  constructor(
    private readonly messages: MessageNotifications,
    private readonly recording: RecordingNotifications,
  ) {}

  @ListensTo(MessageSent)
  async messageSent({ organizationId, messageId }: MessageSent): Promise<void> {
    await this.messages.plan(organizationId, messageId);
  }

  @ListensTo(RecordingSwitched)
  async recordingSwitched(event: RecordingSwitched): Promise<void> {
    await this.recording.plan(event.organizationId, event);
  }
}
