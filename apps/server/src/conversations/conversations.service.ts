import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  type ConversationDto,
  type ConversationRole,
  type CreateGroupBody,
  type UpdateConversationBody,
  rooms,
} from '@messenger/shared';
import { roleHasPermission } from '../auth/org-context.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import {
  type ConversationDoc,
  type ConversationMemberDoc,
  MODELS,
  type MessageDoc,
} from '../db/schemas.js';
import { MemberProfilesService } from '../orgs/member-profiles.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { Actor } from './actor.js';
import { toConversationDto, toMessageDto } from './mappers.js';

/** Conversations with at most this many members expose all member watermarks. */
const FULL_MEMBERS_LIMIT = 256;

@Injectable()
export class ConversationsService {
  constructor(
    @InjectModel(MODELS.Conversation) private readonly conversations: Model<ConversationDoc>,
    @InjectModel(MODELS.ConversationMember) private readonly members: Model<ConversationMemberDoc>,
    @InjectModel(MODELS.Message) private readonly messages: Model<MessageDoc>,
    private readonly authDb: AuthDbService,
    private readonly profiles: MemberProfilesService,
    private readonly realtime: RealtimeService,
  ) {}

  // ---------------------------------------------------------------------------
  // Access helpers
  // ---------------------------------------------------------------------------

  async requireMembership(actor: Actor, conversationId: string) {
    const [conv, me] = await Promise.all([
      this.conversations.findOne({ _id: conversationId, orgId: actor.orgId }).lean(),
      this.members.findOne({ orgId: actor.orgId, conversationId, userId: actor.userId }).lean(),
    ]);
    if (!conv || !me) throw new NotFoundException('Conversation not found');
    return { conv, me };
  }

  private requireConvAdmin(me: { role: string }) {
    if (me.role !== 'admin') throw new ForbiddenException('Conversation admin only');
  }

  /** Member user ids of a conversation (calls: who to ring). */
  async listMemberIds(orgId: string, conversationId: string, limit = 1000): Promise<string[]> {
    const rows = await this.members.find({ orgId, conversationId }, { userId: 1 }).limit(limit).lean();
    return rows.map((r) => r.userId);
  }

  async findConversation(orgId: string, conversationId: string) {
    return this.conversations.findOne({ _id: conversationId, orgId }).lean();
  }

  async listConversationIdsForUser(orgId: string, userId: string): Promise<string[]> {
    const rows = await this.members.find({ orgId, userId }, { conversationId: 1 }).lean();
    return rows.map((r) => r.conversationId);
  }

  /** Ids of members that are org members (others are silently dropped). */
  private async filterOrgMembers(orgId: string, userIds: string[]): Promise<string[]> {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return [];
    const found = await this.authDb.findMembers(orgId, unique);
    const ok = new Set(found.map((m) => m.userId));
    return unique.filter((id) => ok.has(id));
  }

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  async listForUser(actor: Actor): Promise<ConversationDto[]> {
    const mine = await this.members
      .find({ orgId: actor.orgId, userId: actor.userId })
      .sort({ lastMessageAt: -1 })
      .limit(1000)
      .lean();
    if (mine.length === 0) return [];
    const ids = mine.map((m) => m.conversationId);
    const convs = await this.conversations.find({ orgId: actor.orgId, _id: { $in: ids } }).lean();
    return this.buildDtos(actor, convs, mine);
  }

  async getDto(actor: Actor, conversationId: string): Promise<ConversationDto> {
    const { conv, me } = await this.requireMembership(actor, conversationId);
    const [dto] = await this.buildDtos(actor, [conv], [me]);
    return dto!;
  }

  /** DTO as seen by an arbitrary member (used for realtime fan-out). */
  async getDtoForUser(orgId: string, userId: string, conversationId: string) {
    return this.getDto({ orgId, userId, role: 'member', isOrgAdmin: false }, conversationId);
  }

  private async buildDtos(
    actor: Actor,
    convs: (ConversationDoc | Record<string, any>)[], // eslint-disable-line @typescript-eslint/no-explicit-any
    mine: Record<string, any>[], // eslint-disable-line @typescript-eslint/no-explicit-any
  ): Promise<ConversationDto[]> {
    const meById = new Map(mine.map((m) => [m.conversationId, m]));
    const smallIds = convs
      .filter((c) => (c.memberCount ?? 0) <= FULL_MEMBERS_LIMIT)
      .map((c) => String(c._id));
    const lastIds = convs.map((c) => c.lastMessageId).filter(Boolean) as string[];

    const [allMembers, lastMessages] = await Promise.all([
      smallIds.length
        ? this.members.find({ orgId: actor.orgId, conversationId: { $in: smallIds } }).lean()
        : Promise.resolve([]),
      lastIds.length
        ? this.messages.find({ orgId: actor.orgId, _id: { $in: lastIds } }).lean()
        : Promise.resolve([]),
    ]);

    const membersByConv = new Map<string, typeof allMembers>();
    for (const m of allMembers) {
      const list = membersByConv.get(m.conversationId) ?? [];
      list.push(m);
      membersByConv.set(m.conversationId, list);
    }
    const lastById = new Map(lastMessages.map((m) => [String(m._id), m]));

    return convs
      .map((c) => {
        const id = String(c._id);
        const me = meById.get(id);
        const last = c.lastMessageId ? lastById.get(c.lastMessageId) : null;
        const visibleLast = last && me && last.seq > (me.joinedSeq ?? 0) ? toMessageDto(last) : null;
        return toConversationDto(c, me, membersByConv.get(id) ?? (me ? [me] : []), visibleLast);
      })
      .sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt));
  }

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  async createDirect(actor: Actor, otherUserId: string): Promise<ConversationDto> {
    if (otherUserId === actor.userId) throw new BadRequestException('Cannot chat with yourself');
    const [ok] = await this.filterOrgMembers(actor.orgId, [otherUserId]);
    if (!ok) throw new NotFoundException('User is not a member of this organization');

    const directKey = [actor.userId, otherUserId].sort().join(':');
    let conv = await this.conversations.findOne({ orgId: actor.orgId, directKey }).lean();
    if (!conv) {
      try {
        conv = (
          await this.conversations.create({
            orgId: actor.orgId,
            type: 'direct',
            createdBy: actor.userId,
            directKey,
            memberCount: 2,
          })
        ).toObject();
      } catch (err) {
        if ((err as { code?: number }).code !== 11000) throw err;
        conv = await this.conversations.findOne({ orgId: actor.orgId, directKey }).lean();
      }
      await this.upsertMembers(actor.orgId, String(conv!._id), [actor.userId, otherUserId], 'member', 0);
      await this.announce(actor.orgId, String(conv!._id), [actor.userId, otherUserId]);
    }
    return this.getDto(actor, String(conv!._id));
  }

  async canCreateGroups(actor: Actor): Promise<boolean> {
    if (actor.isOrgAdmin || roleHasPermission(actor.role, { conversation: ['create'] })) return true;
    return (await this.profiles.get(actor.orgId, actor.userId)).canCreateGroups;
  }

  async createGroup(actor: Actor, body: CreateGroupBody): Promise<ConversationDto> {
    if (!(await this.canCreateGroups(actor))) {
      throw new ForbiddenException({ message: 'Not allowed to create groups', code: 'CANNOT_CREATE_GROUPS' });
    }
    const memberIds = (await this.filterOrgMembers(actor.orgId, body.memberIds)).filter(
      (id) => id !== actor.userId,
    );
    const conv = await this.conversations.create({
      orgId: actor.orgId,
      type: body.type,
      name: body.name,
      createdBy: actor.userId,
      memberCount: memberIds.length + 1,
    });
    const id = String(conv._id);
    await this.upsertMembers(actor.orgId, id, [actor.userId], 'admin', 0);
    await this.upsertMembers(actor.orgId, id, memberIds, 'member', 0);
    await this.announce(actor.orgId, id, [actor.userId, ...memberIds]);
    return this.getDto(actor, id);
  }

  async update(actor: Actor, conversationId: string, body: UpdateConversationBody) {
    const { conv, me } = await this.requireMembership(actor, conversationId);
    if (conv.type === 'direct') throw new BadRequestException('Direct conversations cannot be edited');
    this.requireConvAdmin(me);
    await this.conversations.updateOne({ _id: conversationId, orgId: actor.orgId }, { $set: body });
    await this.broadcastUpsert(actor.orgId, conversationId);
    return this.getDto(actor, conversationId);
  }

  async addMembers(actor: Actor, conversationId: string, userIds: string[]) {
    const { conv, me } = await this.requireMembership(actor, conversationId);
    if (conv.type === 'direct') throw new BadRequestException('Cannot add members to a direct chat');
    this.requireConvAdmin(me);
    const valid = await this.filterOrgMembers(actor.orgId, userIds);
    const existing = await this.members
      .find({ orgId: actor.orgId, conversationId, userId: { $in: valid } }, { userId: 1 })
      .lean();
    const existingIds = new Set(existing.map((e) => e.userId));
    const added = valid.filter((id) => !existingIds.has(id));
    if (added.length === 0) return this.getDto(actor, conversationId);

    await this.upsertMembers(actor.orgId, conversationId, added, 'member', conv.lastSeq ?? 0);
    await this.recount(actor.orgId, conversationId);
    await this.announce(actor.orgId, conversationId, added);
    await this.broadcastUpsert(actor.orgId, conversationId);
    return this.getDto(actor, conversationId);
  }

  /** Remove a member (admins) or leave (self). */
  async removeMember(actor: Actor, conversationId: string, userId: string) {
    const { conv, me } = await this.requireMembership(actor, conversationId);
    if (conv.type === 'direct') throw new BadRequestException('Cannot leave a direct chat');
    if (userId !== actor.userId) this.requireConvAdmin(me);

    const res = await this.members.deleteOne({ orgId: actor.orgId, conversationId, userId });
    if (res.deletedCount === 0) throw new NotFoundException('Member not found');

    const remaining = await this.recount(actor.orgId, conversationId);
    if (remaining === 0) {
      await this.deleteConversation(actor.orgId, conversationId);
    } else {
      // Keep at least one admin.
      const admins = await this.members.countDocuments({ orgId: actor.orgId, conversationId, role: 'admin' });
      if (admins === 0) {
        const oldest = await this.members.findOne({ orgId: actor.orgId, conversationId }).sort({ createdAt: 1 });
        if (oldest) await this.members.updateOne({ _id: oldest._id }, { $set: { role: 'admin' } });
      }
      await this.broadcastUpsert(actor.orgId, conversationId);
    }

    const userRoom = rooms.orgUser(actor.orgId, userId);
    this.realtime.leaveRooms(userRoom, rooms.conversation(conversationId));
    this.realtime.toRooms(userRoom, 'conversation:removed', { conversationId });
  }

  async setRole(actor: Actor, conversationId: string, userId: string, role: ConversationRole) {
    const { conv, me } = await this.requireMembership(actor, conversationId);
    if (conv.type === 'direct') throw new BadRequestException('Not applicable to direct chats');
    this.requireConvAdmin(me);
    if (role === 'member' && userId === actor.userId) {
      const admins = await this.members.countDocuments({ orgId: actor.orgId, conversationId, role: 'admin' });
      if (admins <= 1) throw new BadRequestException('A conversation needs at least one admin');
    }
    const res = await this.members.updateOne({ orgId: actor.orgId, conversationId, userId }, { $set: { role } });
    if (res.matchedCount === 0) throw new NotFoundException('Member not found');
    await this.broadcastUpsert(actor.orgId, conversationId);
    return this.getDto(actor, conversationId);
  }

  async remove(actor: Actor, conversationId: string) {
    const { conv, me } = await this.requireMembership(actor, conversationId);
    if (conv.type === 'direct') throw new BadRequestException('Direct chats cannot be deleted');
    this.requireConvAdmin(me);
    await this.deleteConversation(actor.orgId, conversationId);
  }

  private async deleteConversation(orgId: string, conversationId: string) {
    const room = rooms.conversation(conversationId);
    this.realtime.toRooms(room, 'conversation:removed', { conversationId });
    this.realtime.leaveRooms(room, room);
    await Promise.all([
      this.conversations.deleteOne({ _id: conversationId, orgId }),
      this.members.deleteMany({ orgId, conversationId }),
      this.messages.deleteMany({ orgId, conversationId }),
    ]);
  }

  /** Removes a user from all conversations of an org (member removed from org). */
  async removeUserFromOrg(orgId: string, userId: string) {
    const ids = await this.listConversationIdsForUser(orgId, userId);
    for (const conversationId of ids) {
      const conv = await this.conversations.findOne({ _id: conversationId, orgId }).lean();
      if (!conv || conv.type === 'direct') continue;
      await this.members.deleteOne({ orgId, conversationId, userId });
      const remaining = await this.recount(orgId, conversationId);
      if (remaining === 0) await this.deleteConversation(orgId, conversationId);
      else await this.broadcastUpsert(orgId, conversationId);
    }
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private async upsertMembers(
    orgId: string,
    conversationId: string,
    userIds: string[],
    role: ConversationRole,
    joinedSeq: number,
  ) {
    if (userIds.length === 0) return;
    const now = new Date();
    await this.members.bulkWrite(
      userIds.map((userId) => ({
        updateOne: {
          filter: { orgId, conversationId, userId },
          update: {
            $setOnInsert: {
              orgId,
              conversationId,
              userId,
              role,
              joinedSeq,
              deliveredSeq: joinedSeq,
              readSeq: joinedSeq,
              lastMessageAt: now,
            },
          },
          upsert: true,
        },
      })),
    );
  }

  private async recount(orgId: string, conversationId: string): Promise<number> {
    const n = await this.members.countDocuments({ orgId, conversationId });
    await this.conversations.updateOne({ _id: conversationId, orgId }, { $set: { memberCount: n } });
    return n;
  }

  /** Joins the users' sockets (any replica) to the conversation room and pushes the DTO. */
  private async announce(orgId: string, conversationId: string, userIds: string[]) {
    for (const userId of userIds) {
      const room = rooms.orgUser(orgId, userId);
      this.realtime.joinRooms(room, rooms.conversation(conversationId));
      const dto = await this.getDtoForUser(orgId, userId, conversationId);
      this.realtime.toRooms(room, 'conversation:upsert', dto);
    }
  }

  /** Pushes a fresh DTO to every member (role/name/membership changes). */
  async broadcastUpsert(orgId: string, conversationId: string) {
    const all = await this.members.find({ orgId, conversationId }, { userId: 1 }).limit(FULL_MEMBERS_LIMIT).lean();
    for (const m of all) {
      const dto = await this.getDtoForUser(orgId, m.userId, conversationId);
      this.realtime.toOrgUser(orgId, m.userId, 'conversation:upsert', dto);
    }
  }
}
