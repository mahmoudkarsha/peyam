import { Injectable } from "@nestjs/common";
import { CallMessages as ChatMessages } from "@/contexts/chat/index.js";
import {
  type CallMessage,
  CallMessages,
} from "../../../application/ports/call-messages.js";

/** The area `chat` keeps the message, and tells it. */
@Injectable()
export class ChatCallMessages extends CallMessages {
  constructor(private readonly messages: ChatMessages) {
    super();
  }

  async write(
    organizationId: string,
    {
      callId,
      conversationId,
      startedByUserId,
      video,
      outcome,
      durationSeconds,
      recorded,
    }: CallMessage,
  ): Promise<void> {
    await this.messages.write({
      organizationId,
      conversationId,
      callerUserId: startedByUserId,
      call: { callId, video, outcome, durationSeconds, recorded },
    });
  }

  async markRecorded(organizationId: string, callId: string): Promise<void> {
    await this.messages.markRecorded(organizationId, callId);
  }
}
