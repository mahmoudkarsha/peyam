import { Injectable } from "@nestjs/common";
import type { Person } from "../../../../../shared/person.js";
import {
  type CallConversation,
  CallConversations,
} from "../../../application/ports/call-conversations.js";
import { CallMessages } from "../../../application/ports/call-messages.js";
import { CallPeople } from "../../../application/ports/call-people.js";

/** Until the conversations are in this branch, there are none: every call is refused with `CONVERSATION_NOT_FOUND`. */
@Injectable()
export class UnconnectedConversations extends CallConversations {
  find(): Promise<CallConversation | undefined> {
    return Promise.resolve(undefined);
  }

  get(): Promise<CallConversation | undefined> {
    return Promise.resolve(undefined);
  }
}

/** Until the messages are in this branch. */
@Injectable()
export class UnconnectedMessages extends CallMessages {
  write(): Promise<void> {
    return Promise.resolve();
  }

  markRecorded(): Promise<void> {
    return Promise.resolve();
  }
}

/** Until the area `organizations` says who people are (`People`). */
@Injectable()
export class UnconnectedPeople extends CallPeople {
  of(): Promise<ReadonlyMap<string, Person>> {
    return Promise.resolve(new Map());
  }
}
