import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Page } from "@/shared/http/page.js";
import { ConversationMemberNotFoundError } from "../domain/conversation.errors.js";
import {
  assertAdminStays,
  assertIsGroup,
  assertMayManage,
  type ConversationRole,
  type Membership,
} from "../domain/conversation.js";
import {
  memberPageOf,
  type NamedMember,
  placeIn,
} from "../domain/member-order.js";
import { ConversationAccess } from "./conversation-access.js";
import { ConversationEnding } from "./conversation-ending.js";
import { ConversationNews } from "./conversation-news.js";
import {
  type ConversationMemberResponse,
  type ConversationResponse,
  toMemberResponse,
} from "./conversation-response.js";
import { ConversationViews } from "./conversation-views.js";
import { ChatPeople } from "./ports/chat-people.js";
import {
  type ConversationMember,
  ConversationRepository,
} from "./ports/conversation.repository.js";

/** Who is in a conversation. Its admins add people, name other admins and remove them, and everybody can leave. */
@Injectable()
export class ConversationMemberService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly access: ConversationAccess,
    private readonly views: ConversationViews,
    private readonly news: ConversationNews,
    private readonly ending: ConversationEnding,
    private readonly people: ChatPeople,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Admins first, then by name. The names belong to another area, so all members are read for each page, in two statements.
   *
   * @throws ConversationNotFoundError
   */
  async list(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    limit: number,
    cursor?: string,
  ): Promise<Page<ConversationMemberResponse>> {
    return this.uow.runFor(organizationId, async () => {
      const { memberCount } = await this.access.find(conversationId, id);
      const members = await this.conversations.members(conversationId);
      const people = await this.people.of(
        organizationId,
        members.map(({ userId }) => userId),
      );
      const named = members.map((member): NamedMember<ConversationMember> => ({
        id: member.userId,
        place: placeIn(member.role, people.get(member.userId)?.name ?? ""),
        member,
      }));
      const { items, ...rest } = memberPageOf(named, limit, cursor);
      return {
        ...rest,
        items: items.map(({ member }) =>
          toMemberResponse(member, memberCount, people),
        ),
      };
    });
  }

  /**
   * They see what is written from now on. Who is in it already, or isn't in the organization, is left out.
   *
   * @throws ConversationNotFoundError
   * @throws ConversationIsDirectError
   * @throws ForbiddenError when the caller isn't its admin.
   */
  async add(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<ConversationResponse> {
    const tell = await this.uow.runFor(organizationId, async () => {
      const own = await this.access.hold(conversationId, id);
      assertMayManage(own);
      const members = await this.people.membersAmong(organizationId, userIds);
      const joined = await this.conversations.join({
        conversationId,
        userIds: members,
        role: "MEMBER",
      });
      if (joined.length === 0) return undefined;
      return this.news.changed(
        organizationId,
        conversationId,
        own.memberCount + joined.length,
        joined,
      );
    });
    await tell?.();
    return this.views.one(organizationId, id, conversationId);
  }

  /**
   * @throws ConversationNotFoundError
   * @throws ConversationIsDirectError
   * @throws ForbiddenError when the caller isn't its admin.
   * @throws ConversationMemberNotFoundError
   * @throws ConversationLastAdminError when nobody would be admin any more.
   */
  async setRole(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    {
      userId,
      role,
    }: { readonly userId: string; readonly role: ConversationRole },
  ): Promise<ConversationMemberResponse> {
    const { tell, member } = await this.uow.runFor(organizationId, async () => {
      const own = await this.access.hold(conversationId, id);
      assertMayManage(own);
      const target = await this.findMember(conversationId, userId);
      const admins = await this.conversations.countAdmins(conversationId);
      assertAdminStays(target, role, admins);
      const isNew = target.role !== role;
      if (isNew) await this.conversations.setRole(conversationId, userId, role);
      return {
        member: await this.show(organizationId, target),
        tell: isNew
          ? await this.news.changed(
              organizationId,
              conversationId,
              own.memberCount,
            )
          : undefined,
      };
    });
    await tell?.();
    return member;
  }

  /**
   * Removes somebody, or the caller leaves.
   *
   * @throws ConversationNotFoundError
   * @throws ConversationIsDirectError
   * @throws ForbiddenError when it is somebody else and the caller isn't its admin.
   * @throws ConversationMemberNotFoundError
   */
  async remove(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    userId: string,
  ): Promise<void> {
    const tell = await this.uow.runFor(organizationId, async () => {
      const own = await this.access.hold(conversationId, id);
      assertIsGroup(own.type);
      if (userId === id) return this.ending.takeOut(organizationId, own);
      assertMayManage(own);
      const target = await this.findMember(conversationId, userId);
      return this.ending.takeOut(organizationId, target);
    });
    await tell();
  }

  private async findMember(
    conversationId: string,
    userId: string,
  ): Promise<Membership> {
    const found = await this.conversations.membership(conversationId, userId);
    if (found === undefined) throw new ConversationMemberNotFoundError();
    return found;
  }

  private async show(
    organizationId: string,
    { conversationId, userId, memberCount }: Membership,
  ): Promise<ConversationMemberResponse> {
    const member = await this.conversations.member(conversationId, userId);
    if (member === undefined) throw new ConversationMemberNotFoundError();
    const people = await this.people.of(organizationId, [userId]);
    return toMemberResponse(member, memberCount, people);
  }
}
