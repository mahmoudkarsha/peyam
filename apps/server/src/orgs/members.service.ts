import { Injectable, NotFoundException } from '@nestjs/common';
import type { MemberProfile } from '@messenger/shared';
import { AuthDbService, type AuthMember } from '../auth/auth-db.service.js';
import { MemberProfilesService } from './member-profiles.service.js';

/** Builds member profile DTOs (Better Auth user + member + Messenger profile). */
@Injectable()
export class MembersService {
  constructor(
    private readonly authDb: AuthDbService,
    private readonly profiles: MemberProfilesService,
  ) {}

  async build(orgId: string, members: AuthMember[], includeEmail: boolean): Promise<MemberProfile[]> {
    if (members.length === 0) return [];
    const userIds = members.map((m) => m.userId);
    const [users, profiles] = await Promise.all([
      this.authDb.findUsers(userIds),
      this.profiles.getMany(orgId, userIds),
    ]);
    const userById = new Map(users.map((u) => [u.id, u]));
    return members
      .filter((m) => userById.has(m.userId))
      .map((m) => {
        const u = userById.get(m.userId)!;
        const p = profiles.get(m.userId);
        return {
          userId: m.userId,
          memberId: m.id,
          name: u.name,
          ...(includeEmail ? { email: u.email } : {}),
          image: u.image?.startsWith('file:') ? `/api/avatars/${u.id}` : (u.image ?? null),
          handle: p?.handle ?? null,
          bio: p?.bio ?? null,
          role: m.role,
        };
      });
  }

  async list(orgId: string, includeEmail: boolean): Promise<MemberProfile[]> {
    return this.build(orgId, await this.authDb.listMembers(orgId), includeEmail);
  }

  async lookup(orgId: string, userIds: string[]): Promise<MemberProfile[]> {
    return this.build(orgId, await this.authDb.findMembers(orgId, userIds), false);
  }

  async one(orgId: string, userId: string, includeEmail = false): Promise<MemberProfile> {
    const m = await this.authDb.findMember(orgId, userId);
    if (!m) throw new NotFoundException('Member not found');
    const [dto] = await this.build(orgId, [m], includeEmail);
    if (!dto) throw new NotFoundException('Member not found');
    return dto;
  }

  async byHandle(orgId: string, handle: string): Promise<MemberProfile> {
    const p = await this.profiles.findByHandle(orgId, handle);
    if (!p) throw new NotFoundException({ message: 'No member with this handle', code: 'HANDLE_NOT_FOUND' });
    return this.one(orgId, p.userId);
  }
}
