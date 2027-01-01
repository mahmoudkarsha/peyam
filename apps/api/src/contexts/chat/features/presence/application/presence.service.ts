import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { LiveSender } from "@/shared/live/live-sender.js";
import { OrganizationMembers } from "./ports/organization-members.js";
import { type Presence, PresenceBoard } from "./ports/presence-board.js";
import { presenceChanged } from "./presence-message.js";

/** Somebody who comes and goes this often in one moment is told again with their next change. */
const MOST_TELLINGS = 3;

/** Shows and tells who is online. There is nothing to save, so no transaction. */
@Injectable()
export class PresenceService {
  constructor(
    private readonly board: PresenceBoard,
    private readonly members: OrganizationMembers,
    private readonly live: LiveSender,
  ) {}

  /** Of those who are members of the caller's organization. The others are left out. */
  async list(
    { organizationId }: MemberCaller,
    userIds: readonly string[],
  ): Promise<Presence[]> {
    const asked = [...new Set(userIds)];
    const members = await this.members.among(organizationId, asked);
    return this.board.of(
      organizationId,
      asked.filter((userId) => members.has(userId)),
    );
  }

  /**
   * Tells the whole organization that somebody came or went. Two copies of the API can have this to tell at the same moment, so each looks
   * again after it has told: what everybody hears last is what holds.
   */
  async tell(organizationId: string, userId: string): Promise<void> {
    let told: boolean | undefined;
    for (let round = 0; round < MOST_TELLINGS; round++) {
      // oxlint-disable-next-line no-await-in-loop -- each round looks at what has changed since the one before
      const [presence] = await this.board.of(organizationId, [userId]);
      if (presence === undefined || presence.isOnline === told) return;
      // oxlint-disable-next-line no-await-in-loop
      await this.live.toOrganization(organizationId, presenceChanged(presence));
      told = presence.isOnline;
    }
  }

  /** For an organization that is removed. Whether there was something to forget. */
  async forget(organizationId: string): Promise<boolean> {
    return this.board.forget(organizationId);
  }
}
