import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { type AuditEntry, AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { OrganizationDoor } from "@/shared/authentication/organization-door.js";
import { hashOfToken } from "@/shared/authentication/token-hash.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { type Page, pageOf } from "@/shared/http/page.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { AddressRefusals } from "../../../shared/address-refusals.js";
import { InvitationNotFoundError } from "../domain/organization-invitation.errors.js";
import {
  endOf,
  keptSince,
  newToken,
  type OrganizationInvitation,
  refuseOtherOrder,
  type WantedInvitation,
} from "../domain/organization-invitation.js";
import { OrganizationInvitationMail } from "./ports/organization-invitation-mail.js";
import { OrganizationInvitationRepository } from "./ports/organization-invitation.repository.js";
import { OrganizationMembers } from "./ports/organization-members.js";

/** So many emails can be sent for one organization in an hour, new invitations and those sent again together. */
const LINKS_PER_HOUR = 100;
const HOUR_MS = 60 * 60_000;

/** Lets owners and admins invite people into their organization. */
@Injectable()
export class OrganizationInvitationService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly invitations: OrganizationInvitationRepository,
    private readonly members: OrganizationMembers,
    private readonly mail: OrganizationInvitationMail,
    private readonly limiter: RateLimiter,
    private readonly refusals: AddressRefusals,
    private readonly door: OrganizationDoor,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** Those that nobody accepted or revoked, also when their time is over. The newest first. */
  async list(
    { organizationId }: MemberCaller,
    limit: number,
    cursor?: string,
  ): Promise<Page<OrganizationInvitation>> {
    const found = await this.uow.runFor(organizationId, async () =>
      this.invitations.listOpen(organizationId, limit + 1, cursor),
    );
    return pageOf(found, limit);
  }

  /**
   * Invites an address, which ends its earlier invitation to this organization, and emails the link.
   *
   * @throws DomainError with `MEMBER_EXISTS`, `ACCOUNT_IN_OTHER_CUSTOMER` or `REGISTRATION_DISABLED`
   * @throws RateLimitedError when the organization sent too many, or too many addresses were refused.
   * @throws InvitationKeyReusedError when the key made an invitation for somebody else.
   */
  async invite(
    caller: MemberCaller,
    wanted: WantedInvitation,
    idempotencyKey?: string,
  ): Promise<OrganizationInvitation> {
    const { organizationId } = caller;
    await this.refuseMore(organizationId);
    return this.changeWatched(caller, async () => {
      await this.members.refuseWhoMayNotInvite(caller);
      const made = await this.madeWith(organizationId, idempotencyKey);
      if (made !== undefined) {
        refuseOtherOrder(made, wanted);
        return made;
      }
      await this.members.refuseNewcomer(organizationId, wanted.email);
      return this.make(caller, wanted, idempotencyKey);
    });
  }

  /**
   * Emails a new link for 7 more days, also when the time was over. The link before it works no more.
   *
   * @throws InvitationNotFoundError when there is none here, or it was accepted or revoked.
   * @throws DomainError with `MEMBER_EXISTS`, `ACCOUNT_IN_OTHER_CUSTOMER` or `REGISTRATION_DISABLED`
   * @throws RateLimitedError when the organization sent too many.
   */
  async renew(
    caller: MemberCaller,
    id: string,
  ): Promise<OrganizationInvitation> {
    const { organizationId } = caller;
    // Before anything is counted: an ID of another organization is simply not there.
    await this.uow.runFor(organizationId, async () =>
      this.findOpen(organizationId, id),
    );
    await this.refuseMore(organizationId);
    return this.changeWatched(caller, async () => {
      await this.members.refuseWhoMayNotInvite(caller);
      const before = await this.findOpen(organizationId, id);
      await this.members.refuseNewcomer(organizationId, before.email);
      const token = newToken();
      const invitation = { ...before, expiresAt: endOf(new Date()) };
      await this.invitations.renew(organizationId, id, {
        tokenHash: hashOfToken(token),
        expiresAt: invitation.expiresAt,
      });
      await this.record("invitation.renewed", id, { role: invitation.role });
      await this.mail.send(id, token);
      await this.members.invitationsChanged(organizationId);
      return invitation;
    });
  }

  /** @throws InvitationNotFoundError when there is none here, or it was accepted or revoked. */
  async revoke(caller: MemberCaller, id: string): Promise<void> {
    const { organizationId } = caller;
    await this.members.change(organizationId, async () => {
      await this.members.refuseWhoMayNotInvite(caller);
      const { role } = await this.findOpen(organizationId, id);
      await this.invitations.setStatus(organizationId, id, "REVOKED");
      await this.record("invitation.revoked", id, { role });
      await this.members.invitationsChanged(organizationId);
    });
  }

  /** Deletes those of all organizations that ended 30 days ago: the address may belong to somebody who never answered. */
  async deleteOld(now: Date): Promise<void> {
    await this.uow.run(async () =>
      this.invitations.deleteEndedBefore(keptSince(now)),
    );
  }

  /** In one transaction, and counted when the address is refused because of an account. */
  private async changeWatched<Result>(
    caller: MemberCaller,
    work: () => Promise<Result>,
  ): Promise<Result> {
    return this.refusals.watch(caller, async () =>
      this.members.change(caller.organizationId, work),
    );
  }

  private async make(
    { id: inviterId, organizationId }: MemberCaller,
    { email, role, locale }: WantedInvitation,
    idempotencyKey: string | undefined,
  ): Promise<OrganizationInvitation> {
    const token = newToken();
    const id = randomUUIDv7();
    const now = new Date();
    const ended = await this.invitations.revokeOpenFor(organizationId, email);
    for (const before of ended)
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.record("invitation.revoked", before, { replacedBy: id });
    await this.invitations.add(organizationId, {
      id,
      email,
      role,
      locale,
      inviterId,
      tokenHash: hashOfToken(token),
      idempotencyKey,
      createdAt: now,
      expiresAt: endOf(now),
    });
    await this.record("invitation.created", id, { role });
    await this.mail.send(id, token);
    await this.members.invitationsChanged(organizationId);
    return this.findOpen(organizationId, id);
  }

  private async madeWith(
    organizationId: string,
    key: string | undefined,
  ): Promise<OrganizationInvitation | undefined> {
    if (key === undefined) return undefined;
    return this.invitations.findByKey(organizationId, key);
  }

  private async refuseMore(organizationId: string): Promise<void> {
    await this.door.refuseNewPeople(organizationId);
    const { hits, endsInMs } = await this.limiter.count(
      `organization-invitations:${organizationId}`,
      HOUR_MS,
    );
    if (hits > LINKS_PER_HOUR)
      throw new RateLimitedError(Math.ceil(endsInMs / 1000));
  }

  private async findOpen(
    organizationId: string,
    id: string,
  ): Promise<OrganizationInvitation> {
    const invitation = await this.invitations.findOpen(organizationId, id);
    if (invitation === undefined) throw new InvitationNotFoundError();
    return invitation;
  }

  /** Never the address: the audit log is kept longer than an invitation. */
  private async record(
    action: AuditEntry["action"],
    id: string,
    metadata: { role?: string; replacedBy?: string },
  ): Promise<void> {
    await this.audit.record({
      action,
      target: { type: "invitation", id },
      metadata,
    });
  }
}
