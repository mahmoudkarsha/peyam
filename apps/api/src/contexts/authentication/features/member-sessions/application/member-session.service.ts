import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { LoginChanges } from "@/shared/authentication/login-changes.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { SessionsEnded } from "../../../shared/integration-events.js";
import { ManagedMembers } from "./ports/managed-members.js";
import { MemberSessionRepository } from "./ports/member-session.repository.js";

/** So many people are in one event: it is one message. */
const PEOPLE_PER_EVENT = 500;

/** Signs members out, and lets them have only one login where their organization says so. */
@Injectable()
export class MemberSessionService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly sessions: MemberSessionRepository,
    private readonly members: ManagedMembers,
    private readonly logins: LoginChanges,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Ends every login of a member.
   *
   * @throws DomainError with `MEMBER_NOT_FOUND`, or `FORBIDDEN` for an owner when the caller isn't one.
   */
  async endOf(caller: MemberCaller, userId: string): Promise<void> {
    await this.uow.runFor(caller.organizationId, async () => {
      await this.members.refuseWhoIsNotManaged(caller, userId);
      await this.sessions.hold(userId);
      await this.sessions.endAllOf(userId);
      await this.audit.record({
        action: "member.signed-out",
        target: { type: "user", id: userId },
      });
      await this.tellByAdmin([userId]);
    });
  }

  /** Ends every login of all other members, also of owners. All logins of the caller stay. */
  async endAll(caller: MemberCaller): Promise<void> {
    const { organizationId, id } = caller;
    await this.uow.runFor(organizationId, async () => {
      await this.members.refuseWhoDoesNotManage(caller);
      const people = await this.sessions.endAllInBut(organizationId, id);
      await this.audit.record({
        action: "organization.members-signed-out",
        target: { type: "organization", id: organizationId },
        metadata: { count: people.length },
      });
      await this.tellByAdmin(people);
    });
  }

  /**
   * After somebody entered an organization. Where everybody has one login at a time, their other ones end, in whatever organization those
   * are. Of two that enter at the same moment, the first one stays.
   */
  async entered(
    organizationId: string,
    userId: string,
    sessionId: string,
  ): Promise<void> {
    if (!(await this.members.hasSingleDevice(organizationId))) return;
    const ended = await this.uow.runFor(organizationId, async () => {
      await this.sessions.hold(userId);
      const count = await this.sessions.endOthers(userId, sessionId);
      if (count === 0) return count;
      await this.events.publishReliably([
        new SessionsEnded(
          [userId],
          "SIGNED_IN_ELSEWHERE",
          new Date().toISOString(),
          sessionId,
        ),
      ]);
      return count;
    });
    // The event does it too, but as a job. Until then any other check would find the login gone, and call it signed out.
    if (ended > 0)
      await this.logins.tell({ userId, reason: "SIGNED_IN_ELSEWHERE" });
  }

  private async tellByAdmin(userIds: readonly string[]): Promise<void> {
    const endedAt = new Date().toISOString();
    const events: SessionsEnded[] = [];
    for (let at = 0; at < userIds.length; at += PEOPLE_PER_EVENT)
      events.push(
        new SessionsEnded(
          userIds.slice(at, at + PEOPLE_PER_EVENT),
          "SIGNED_OUT_BY_ADMIN",
          endedAt,
        ),
      );
    await this.events.publishReliably(events);
  }
}
