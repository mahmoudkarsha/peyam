import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { OrganizationDoor } from "@/shared/authentication/organization-door.js";
import type { Locale } from "@/shared/languages/locale.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { AddressRefusals } from "../../../shared/address-refusals.js";
import { AccountDirectory } from "../../accounts/index.js";
import {
  type AddedMember,
  type AddedRole,
  refuseOtherPerson,
} from "../domain/added-member.js";
import { OrganizationPeople } from "./ports/organization-people.js";

/** Each one hashes a password, which is slow on purpose. */
const PER_MINUTE = 30;

/** Whom an owner or admin adds. */
export interface PersonToMake {
  readonly name: string;
  /** In small letters. */
  readonly email: string;
  readonly role: AddedRole;
  readonly temporaryPassword: string;
  readonly handle?: string | undefined;
  readonly createsGroups?: boolean | undefined;
}

/** What comes with the request, and not from the form. */
export interface AddingOptions {
  /** The language of the new account. */
  readonly locale: Locale;
  readonly idempotencyKey?: string | undefined;
}

/** Adds people who get no email: with an account, and a password that whoever adds them tells them. */
@Injectable()
export class AddedMemberService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly people: OrganizationPeople,
    private readonly accounts: AccountDirectory,
    private readonly door: OrganizationDoor,
    private readonly limiter: RateLimiter,
    private readonly refusals: AddressRefusals,
    private readonly audit: AuditLog,
  ) {}

  /**
   * The account and the membership are made together or not at all.
   *
   * @throws ForbiddenError when an admin adds an owner.
   * @throws AccountExistsError when the address has an account: nobody joins without their own yes.
   * @throws DomainError with `MEMBER_EXISTS`, `ACCOUNT_IN_OTHER_CUSTOMER`, `MEMBER_HANDLE_TAKEN` or `REGISTRATION_DISABLED`
   * @throws AddedKeyReusedError when the key added somebody else.
   * @throws RateLimitedError when the organization adds too many in a minute, or too many addresses were refused.
   */
  async add(
    caller: MemberCaller,
    person: PersonToMake,
    { locale, idempotencyKey }: AddingOptions,
  ): Promise<AddedMember> {
    const { organizationId } = caller;
    await this.people.refuseRole(caller, person.role);
    await this.door.refuseNewPeople(organizationId);
    await this.limiter.takeOne(`added-members:${organizationId}`, PER_MINUTE);
    return this.refusals.watch(caller, async () =>
      this.addNow(caller, person, { locale, idempotencyKey }),
    );
  }

  private async addNow(
    caller: MemberCaller,
    person: PersonToMake,
    { locale, idempotencyKey }: AddingOptions,
  ): Promise<AddedMember> {
    const { organizationId } = caller;
    const passwordHash = await this.accounts.hashPassword(
      person.temporaryPassword,
    );
    const { member, isNew } = await this.people.change(
      organizationId,
      async () => {
        await this.people.refuseRole(caller, person.role);
        const before = await this.addedWith(organizationId, idempotencyKey);
        if (before !== undefined) {
          refuseOtherPerson(before, person);
          return { member: before, isNew: false };
        }
        const made = await this.make(organizationId, person, {
          passwordHash,
          locale,
          idempotencyKey,
        });
        return { member: made, isNew: true };
      },
    );
    if (isNew)
      await this.accounts.tellCreated({
        id: member.userId,
        email: member.email,
      });
    return member;
  }

  private async make(
    organizationId: string,
    person: PersonToMake,
    {
      passwordHash,
      locale,
      idempotencyKey,
    }: AddingOptions & { readonly passwordHash: string },
  ): Promise<AddedMember> {
    const { name, email, role, handle, createsGroups } = person;
    await this.people.refuseNewcomer(organizationId, email);
    const userId = await this.accounts.makeAdded({
      name,
      email,
      locale,
      passwordHash,
      organizationId,
    });
    const member = await this.people.add(organizationId, {
      userId,
      role,
      handle,
      createsGroups,
      idempotencyKey,
    });
    await this.audit.record({
      action: "member.added",
      target: { type: "member", id: member.membershipId },
      metadata: { userId, role },
    });
    return member;
  }

  private async addedWith(
    organizationId: string,
    key: string | undefined,
  ): Promise<AddedMember | undefined> {
    return key === undefined
      ? undefined
      : this.people.addedWith(organizationId, key);
  }
}
