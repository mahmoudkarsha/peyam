import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { NewAccount } from "@/shared/authentication/sign-ups.js";
import { hashOfToken } from "@/shared/authentication/token-hash.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Page } from "@/shared/http/page.js";
import type { Locale } from "@/shared/languages/locale.js";
import { AccountExistsError } from "../../../shared/account-exists.error.js";
import {
  AccountInvitation,
  keptSince,
  newInvitationToken,
} from "../domain/account-invitation.js";
import {
  AccountInvitationNotFoundError,
  AccountInvitationNotPendingError,
  InvitationKeyReusedError,
} from "../domain/account-invitation.errors.js";
import { AccountInvitationRepository } from "./ports/account-invitation.repository.js";
import { InvitationMail } from "./ports/invitation-mail.js";

/** What a super admin asks for. */
export interface NewInvitation {
  /** In small letters. */
  readonly email: string;
  /** The language of the email. */
  readonly locale: Locale;
  readonly expiresInDays?: number | undefined;
}

/** A new invitation with its link, which is shown only now. */
export interface MadeInvitation {
  readonly invitation: AccountInvitation;
  readonly link: string;
}

/** Lets super admins invite people while sign-up is closed. */
@Injectable()
export class AccountInvitationService {
  constructor(
    private readonly invitations: AccountInvitationRepository,
    private readonly mail: InvitationMail,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** The newest first. */
  async list(limit: number, cursor?: string): Promise<Page<AccountInvitation>> {
    return this.uow.run(async () => this.invitations.list(limit, cursor));
  }

  /**
   * Invites an address, ends its earlier open invitations and emails the link.
   *
   * @throws AccountExistsError when an account has the address.
   * @throws InvitationKeyReusedError when the key made an invitation already.
   */
  async invite(
    invitedBy: string,
    { email, locale, expiresInDays }: NewInvitation,
    idempotencyKey?: string,
  ): Promise<MadeInvitation> {
    const token = newInvitationToken();
    return this.uow.run(async () => {
      await this.invitations.lock(email);
      await this.refuse(email, idempotencyKey);
      const now = new Date();
      const invitation = AccountInvitation.create({
        id: randomUUIDv7(),
        email,
        locale,
        invitedBy: {
          id: invitedBy,
          name: await this.invitations.accountName(invitedBy),
        },
        now,
        ...(expiresInDays === undefined ? {} : { days: expiresInDays }),
      });
      await this.invitations.revokeOpenFor(email, now);
      await this.invitations.add(
        invitation,
        hashOfToken(token),
        idempotencyKey,
      );
      const { id, expiresAt } = invitation.state;
      const link = await this.mail.send({ id, token, expiresAt });
      await this.audit.record({
        action: "account-invitation.created",
        target: { type: "account-invitation", id },
        metadata: { expiresAt: expiresAt.toISOString() },
      });
      return { invitation, link };
    });
  }

  /**
   * @throws AccountInvitationNotFoundError when there is no such invitation.
   * @throws AccountInvitationNotPendingError when it was accepted or revoked.
   */
  async revoke(id: string): Promise<AccountInvitation> {
    return this.uow.run(async () => {
      const invitation = await this.invitations.find(id);
      if (invitation === undefined)
        throw new AccountInvitationNotFoundError(id);
      invitation.revoke(new Date());
      if (!(await this.invitations.revoke(invitation)))
        throw new AccountInvitationNotPendingError(id);
      await this.audit.record({
        action: "account-invitation.revoked",
        target: { type: "account-invitation", id },
      });
      return invitation;
    });
  }

  /** Signing up uses up every open account invitation of the address. */
  async useUp({ id, email }: NewAccount): Promise<void> {
    await this.uow.run(async () => {
      const accepted = await this.invitations.acceptAllFor(
        email.toLowerCase(),
        id,
        new Date(),
      );
      for (const invitationId of accepted)
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        await this.audit.record({
          action: "account-invitation.accepted",
          target: { type: "account-invitation", id: invitationId },
          actor: { type: "USER", id },
        });
    });
  }

  /** The address belongs to somebody who perhaps never answered, so it isn't kept for ever. */
  async deleteOld(now: Date): Promise<void> {
    await this.uow.run(async () =>
      this.invitations.deleteEndedBefore(keptSince(now)),
    );
  }

  private async refuse(email: string, key: string | undefined): Promise<void> {
    if (key !== undefined && (await this.invitations.isKeyUsed(key)))
      throw new InvitationKeyReusedError();
    if (await this.invitations.accountExists(email))
      throw new AccountExistsError();
  }
}
