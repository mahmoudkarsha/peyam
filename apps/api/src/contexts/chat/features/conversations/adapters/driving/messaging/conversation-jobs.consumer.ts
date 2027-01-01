import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  ConversationEnding,
  REMOVE_CONVERSATION,
} from "../../../application/conversation-ending.js";
import {
  ConversationNews,
  TELL_MEMBERS,
  type TellMembersJob,
} from "../../../application/conversation-news.js";
import {
  LEAVE_GROUPS,
  type LeaveGroupsJob,
  LeavingOrganization,
} from "../../../application/leaving-organization.js";

/** Does the jobs of the conversations. Each opens its own short transactions, because it tells people something after them. */
@Injectable()
export class ConversationJobsConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly news: ConversationNews,
    private readonly ending: ConversationEnding,
    private readonly leaving: LeavingOrganization,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(TELL_MEMBERS, async (message) => {
      const { entered } = message.data as TellMembersJob;
      await this.news.tell(organizationOf(message), message.subject, entered);
    });
    this.jobs.receiveLong(REMOVE_CONVERSATION, async (message) =>
      this.ending.removeContents(organizationOf(message), message.subject),
    );
    this.jobs.receiveLong(LEAVE_GROUPS, async (message) => {
      const { leftAt } = message.data as LeaveGroupsJob;
      await this.leaving.leaveAll(
        organizationOf(message),
        message.subject,
        new Date(leftAt),
      );
    });
  }
}

function organizationOf({ organizationid }: Message): string {
  if (organizationid === undefined)
    throw new Error("A job without an organization");
  return organizationid;
}
