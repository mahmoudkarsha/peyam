import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { OrganizationDoor } from "@/shared/authentication/organization-door.js";
import { hashOfToken } from "@/shared/authentication/token-hash.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { UnauthenticatedError } from "@/shared/errors/shared-errors.js";
import type { Locale } from "@/shared/languages/locale.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { AccountDirectory } from "../../accounts/index.js";
import { InvitationNotFoundError } from "../domain/organization-invitation.errors.js";
import {
  refuseClosed,
  refuseTaking,
} from "../domain/organization-invitation.js";
import {
  type FoundInvitation,
  OrganizationInvitationRepository,
} from "./ports/organization-invitation.repository.js";
import { OrganizationMembers } from "./ports/organization-members.js";

/** As many as sign-ups without an invitation. */
const SIGN_UPS_PER_MINUTE = 5;

/** What somebody brings who has a link and no account. */
export interface InvitedSignUp {
  readonly token: string;
  readonly name: string;
  readonly password: string;
  readonly locale: Locale;
  /** Of their computer, to limit how often they try. */
  readonly address: string;
}

/** What somebody joined. */
export type JoinedOrganization = FoundInvitation["organization"];

/** An invitation, and whether its address can log in. */
export type InspectedInvitation = FoundInvitation & {
  readonly accountExists: boolean;
};

/** What the holder of a link can do. */
@Injectable()
export class InvitationLinkService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly invitations: OrganizationInvitationRepository,
    private readonly members: OrganizationMembers,
    private readonly accounts: AccountDirectory,
    private readonly door: OrganizationDoor,
    private readonly limiter: RateLimiter,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Whose invitation it is and to what, in any status.
   *
   * @throws InvitationNotFoundError when nobody was given this token.
   */
  async inspect(token: string): Promise<InspectedInvitation> {
    return this.uow.run(async () => {
      const found = await this.find(token);
      const accountExists = await this.invitations.hasAccount(
        found.invitation.email,
      );
      return { ...found, accountExists };
    });
  }

  /**
   * The caller joins the organization. Who joined some other way in the meantime keeps their role.
   *
   * @throws InvitationNotFoundError when nobody was given this token.
   * @throws InvitationNotPendingError when it was used or revoked, or its time is over.
   * @throws InvitationForOtherAddressError when somebody else was invited.
   * @throws DomainError with `ACCOUNT_IN_OTHER_CUSTOMER`
   */
  async accept(
    { id: userId }: PersonCaller,
    token: string,
  ): Promise<JoinedOrganization> {
    const { organization } = await this.uow.run(async () => this.find(token));
    await this.door.refuseClosed(organization.id);
    await this.members.change(organization.id, async () => {
      const email = await this.invitations.addressOf(userId);
      if (email === undefined) throw new UnauthenticatedError();
      // Read again under the lock: the same link may be used twice at the same moment.
      const found = await this.find(token);
      refuseTaking(found.invitation, email, new Date());
      await this.take(found, userId);
    });
    return organization;
  }

  /**
   * Makes an account with the invited address, which joins the organization. Also while nobody else can sign up. They log in afterwards with
   * the password that they chose.
   *
   * @throws InvitationNotFoundError when nobody was given this token.
   * @throws InvitationNotPendingError when it was used or revoked, or its time is over.
   * @throws AccountExistsError when the address has an account: they log in and accept.
   */
  async signUp(wanted: InvitedSignUp): Promise<JoinedOrganization> {
    const { token, name, password, locale, address } = wanted;
    await this.limiter.takeOne(
      `invitation-sign-up:${address}`,
      SIGN_UPS_PER_MINUTE,
    );
    const { organization, invitation } = await this.uow.run(async () =>
      this.find(token),
    );
    refuseClosed(invitation, new Date());
    await this.door.refuseClosed(organization.id);
    await this.door.refuseNewPeople(organization.id);
    const passwordHash = await this.accounts.hashPassword(password);
    const { email } = invitation;
    const id = await this.members.change(organization.id, async () => {
      const found = await this.find(token);
      refuseClosed(found.invitation, new Date());
      const made = await this.accounts.makeInvited({
        name,
        email,
        locale,
        passwordHash,
      });
      await this.take(found, made);
      return made;
    });
    await this.accounts.tellCreated({ id, email });
    return organization;
  }

  private async take(
    { invitation, organization }: FoundInvitation,
    userId: string,
  ): Promise<void> {
    const { id, role, email } = invitation;
    if (!(await this.members.hasAddress(organization.id, email)))
      await this.members.join(organization.id, userId, role);
    await this.invitations.setStatus(organization.id, id, "ACCEPTED");
    await this.members.invitationsChanged(organization.id);
    await this.audit.record({
      action: "invitation.accepted",
      target: { type: "invitation", id },
      metadata: { userId, role },
      // Somebody who signs up isn't logged in.
      actor: { type: "USER", id: userId },
    });
  }

  private async find(token: string): Promise<FoundInvitation> {
    const found = await this.invitations.findByToken(hashOfToken(token));
    if (found === undefined) throw new InvitationNotFoundError();
    return found;
  }
}
