import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  cursorOf,
  mapPage,
  type Page,
  pageOf,
  readCursor,
} from "@/shared/http/page.js";
import type { MessageCall } from "../../../shared/message.js";
import {
  type PeopleById,
  type Person,
  personIn,
} from "../../../shared/person.js";
import {
  ChatPeople,
  type ConversationType,
} from "../../conversations/index.js";
import { type PastCallRow, PastCalls } from "./ports/past-calls.repository.js";

/** A call that is over, as the contract describes it. */
export interface PastCallResponse {
  id: string;
  endedAt: string;
  startedBy: Person;
  call: MessageCall;
  conversation: {
    id: string;
    type: ConversationType;
    name?: string;
    otherMember?: Person;
  };
}

/** Which part of the list somebody wants. */
export interface PastCallRange {
  readonly onlyMissed: boolean;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

/** The calls of somebody's conversations that are over. */
@Injectable()
export class PastCallService {
  constructor(
    private readonly calls: PastCalls,
    private readonly people: ChatPeople,
    private readonly uow: UnitOfWork,
  ) {}

  /** The newest first. Two statements, for any number of them. */
  async list(
    { id, organizationId }: MemberCaller,
    { onlyMissed, limit, cursor }: PastCallRange,
  ): Promise<Page<PastCallResponse>> {
    const after =
      cursor === undefined ? undefined : readCursor(cursor, ["time", "id"]);
    return this.uow.runFor(organizationId, async () => {
      const found = await this.calls.list(id, {
        onlyMissed,
        ...(after !== undefined && {
          after: { endedAt: after[0], id: after[1] },
        }),
        limit: limit + 1,
      });
      const page = pageOf(found, limit, (last) =>
        cursorOf(last.endedAt, last.id),
      );
      const people = await this.people.of(
        organizationId,
        page.items.flatMap(peopleOf),
      );
      return mapPage(page, (row) => toResponse(row, people));
    });
  }
}

function peopleOf({ startedByUserId, otherUserId }: PastCallRow): string[] {
  return otherUserId === undefined
    ? [startedByUserId]
    : [startedByUserId, otherUserId];
}

function toResponse(row: PastCallRow, people: PeopleById): PastCallResponse {
  const { conversationName: name, otherUserId } = row;
  return {
    id: row.id,
    endedAt: row.endedAt.toISOString(),
    startedBy: personIn(people, row.startedByUserId),
    call: row.call,
    conversation: {
      id: row.conversationId,
      type: row.conversationType,
      ...(name !== undefined && { name }),
      ...(otherUserId !== undefined && {
        otherMember: personIn(people, otherUserId),
      }),
    },
  };
}
