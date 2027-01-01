import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  ForbiddenError,
  NoOrganizationError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import { cursorOf, type Page, pageOf, readCursor } from "@/shared/http/page.js";
import { ChangeClock } from "../../../shared/change-clock.js";
import { writeChangeCursor } from "../../../shared/change-cursor.js";
import type { AfterCommit } from "../../../shared/chat-live.js";
import { FileUses } from "../../files/index.js";
import {
  ConversationNotFoundError,
  ConversationWithSelfError,
  MemberNotFoundError,
} from "../domain/conversation.errors.js";
import {
  assertMayManage,
  directKeyOf,
  type GroupType,
} from "../domain/conversation.js";
import { ConversationAccess } from "./conversation-access.js";
import { ConversationEnding } from "./conversation-ending.js";
import { ConversationNews } from "./conversation-news.js";
import type { ConversationResponse } from "./conversation-response.js";
import { ConversationViews } from "./conversation-views.js";
import { ChatPeople } from "./ports/chat-people.js";
import {
  type ConversationChanges,
  ConversationRepository,
} from "./ports/conversation.repository.js";
import { UnusedFiles } from "./unused-files.js";

/** What somebody sends to make a group or a channel. */
export interface GroupValues {
  readonly type: GroupType;
  readonly name: string;
  readonly memberUserIds: readonly string[];
  readonly pictureFileId?: string | undefined;
}

/** A page of conversations, and from where an app later asks for changes. */
export interface ConversationList extends Page<ConversationResponse> {
  changesCursor: string;
}

/** A conversation that is there now. */
interface Made {
  readonly conversationId: string;
  /** Missing when it was there before. */
  readonly tell?: AfterCommit;
}

/** Makes, shows, changes and deletes conversations. Only their members reach them, also in their own organization. */
@Injectable()
export class ConversationService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly access: ConversationAccess,
    private readonly views: ConversationViews,
    private readonly news: ConversationNews,
    private readonly ending: ConversationEnding,
    private readonly people: ChatPeople,
    private readonly files: FileUses,
    private readonly unused: UnusedFiles,
    private readonly clock: ChangeClock,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** The caller's own, the last active first. */
  async list(
    { id, organizationId }: MemberCaller,
    limit: number,
    cursor?: string,
  ): Promise<ConversationList> {
    const after =
      cursor === undefined ? undefined : readCursor(cursor, ["time", "id"]);
    return this.uow.runFor(organizationId, async () => {
      // Before the list: what changes while it is read comes again with the changes.
      const { database, snapshot } = await this.clock.now();
      const found = await this.views.list(organizationId, id, {
        ...(after !== undefined && {
          after: { lastActivityAt: after[0], id: after[1] },
        }),
        limit: limit + 1,
      });
      return {
        ...pageOf(found, limit, (last) =>
          cursorOf(new Date(last.lastActivityAt), last.id),
        ),
        changesCursor: writeChangeCursor({
          issuedAt: new Date(),
          database,
          since: snapshot,
        }),
      };
    });
  }

  /** @throws ConversationNotFoundError */
  async get(
    { id, organizationId }: MemberCaller,
    conversationId: string,
  ): Promise<ConversationResponse> {
    return this.views.one(organizationId, id, conversationId);
  }

  /**
   * The one conversation of the two, which is made when there is none.
   *
   * @throws ConversationWithSelfError
   * @throws MemberNotFoundError when the other person isn't in the organization.
   */
  async openDirect(
    { id, organizationId }: MemberCaller,
    otherUserId: string,
  ): Promise<ConversationResponse> {
    const both = [id, otherUserId];
    const directKey = directKeyOf(id, otherUserId);
    if (id === otherUserId) throw new ConversationWithSelfError();
    const { conversationId, tell } = await this.uow.runFor(
      organizationId,
      async () => {
        const members = await this.people.membersAmong(organizationId, both);
        if (!members.includes(otherUserId)) throw new MemberNotFoundError();
        // Removed since the request was let in.
        if (!members.includes(id)) throw new NoOrganizationError();
        const known = await this.conversations.findDirect(directKey);
        if (known !== undefined) return { conversationId: known };
        const made = randomUUIDv7();
        const isMade = await this.conversations.addDirect({
          id: made,
          directKey,
          createdByUserId: id,
        });
        // The other one was faster, and has told both.
        if (!isMade)
          return {
            conversationId: await this.conversations.findDirect(directKey),
          };
        await this.conversations.join({
          conversationId: made,
          userIds: both,
          role: "MEMBER",
        });
        return {
          conversationId: made,
          tell: await this.news.changed(organizationId, made, 2, both),
        };
      },
    );
    await tell?.();
    if (conversationId === undefined) throw new ConversationNotFoundError();
    return this.views.one(organizationId, id, conversationId);
  }

  /**
   * The caller becomes its admin. Who isn't in the organization is left out. The same idempotency key gives the group of the first time.
   *
   * @throws ForbiddenError when the caller may not make groups.
   * @throws FileNotUsableError and others of {@link FileUses.take}, for the picture.
   */
  async create(
    caller: MemberCaller,
    values: GroupValues,
    idempotencyKey?: string,
  ): Promise<ConversationResponse> {
    const { id, organizationId } = caller;
    const { conversationId, tell } = await this.uow.runFor(
      organizationId,
      async (): Promise<Made> => {
        if (!(await this.mayCreate(caller))) throw new ForbiddenError();
        const known = await this.madeWith(id, idempotencyKey);
        return known === undefined
          ? this.make(caller, values, idempotencyKey)
          : { conversationId: known };
      },
    );
    await tell?.();
    return this.views.one(organizationId, id, conversationId);
  }

  /**
   * @throws ConversationNotFoundError
   * @throws ConversationIsDirectError
   * @throws ForbiddenError when the caller isn't its admin.
   * @throws ValidationFailedError when nothing is sent.
   */
  async change(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    changes: ConversationChanges,
  ): Promise<ConversationResponse> {
    const tell = await this.uow.runFor(organizationId, async () => {
      const own = await this.access.hold(conversationId, id);
      const { name, pictureFileId } = changes;
      if (name === undefined && pictureFileId === undefined)
        throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
      assertMayManage(own);
      const { pictureFileId: before } = own;
      if (typeof pictureFileId === "string") {
        // Both at once, so that two changes never wait for each other.
        if (before !== undefined)
          await this.files.hold(organizationId, [before, pictureFileId]);
        await this.takePicture(organizationId, id, pictureFileId);
      }
      await this.conversations.change(conversationId, changes);
      if (
        pictureFileId !== undefined &&
        before !== undefined &&
        before !== pictureFileId
      )
        await this.unused.release(organizationId, [before]);
      return this.news.changed(organizationId, conversationId, own.memberCount);
    });
    await tell();
    return this.views.one(organizationId, id, conversationId);
  }

  /**
   * For everybody, with all its messages. Recordings of its calls stay.
   *
   * @throws ConversationNotFoundError
   * @throws ConversationIsDirectError
   * @throws ForbiddenError when the caller isn't its admin.
   */
  async delete(
    { id, organizationId }: MemberCaller,
    conversationId: string,
  ): Promise<void> {
    const tell = await this.uow.runFor(organizationId, async () => {
      const own = await this.access.hold(conversationId, id);
      assertMayManage(own);
      return this.ending.delete(organizationId, own);
    });
    await tell();
  }

  private async mayCreate({
    id,
    organizationId,
    permissions,
  }: MemberCaller): Promise<boolean> {
    return (
      permissions.includes("conversation:create") ||
      this.people.createsGroups(organizationId, id)
    );
  }

  private async madeWith(
    userId: string,
    key: string | undefined,
  ): Promise<string | undefined> {
    if (key === undefined) return undefined;
    return this.conversations.findByKey(userId, key);
  }

  private async make(
    { id, organizationId }: MemberCaller,
    { type, name, memberUserIds, pictureFileId }: GroupValues,
    idempotencyKey?: string,
  ): Promise<Made> {
    const members = await this.people.membersAmong(organizationId, [
      id,
      ...memberUserIds,
    ]);
    if (!members.includes(id)) throw new NoOrganizationError();
    const conversationId = randomUUIDv7();
    const isMade = await this.conversations.addGroup({
      id: conversationId,
      type,
      name,
      pictureFileId,
      createdByUserId: id,
      idempotencyKey,
    });
    if (!isMade) {
      // The same request was there twice at the same moment.
      const first = await this.madeWith(id, idempotencyKey);
      if (first === undefined) throw new ConversationNotFoundError();
      return { conversationId: first };
    }
    if (pictureFileId !== undefined)
      await this.takePicture(organizationId, id, pictureFileId);
    const join = async (userIds: readonly string[], role: "ADMIN" | "MEMBER") =>
      this.conversations.join({ conversationId, userIds, role });
    await join([id], "ADMIN");
    await join(
      members.filter((userId) => userId !== id),
      "MEMBER",
    );
    await this.audit.record({
      action: "conversation.created",
      target: { type: "conversation", id: conversationId },
      metadata: { type },
    });
    const tell = await this.news.changed(
      organizationId,
      conversationId,
      members.length,
      members,
    );
    return { conversationId, tell };
  }

  private async takePicture(
    organizationId: string,
    userId: string,
    fileId: string,
  ): Promise<void> {
    await this.files.take(
      { organizationId, userId },
      fileId,
      "CONVERSATION_PICTURE",
    );
  }
}
