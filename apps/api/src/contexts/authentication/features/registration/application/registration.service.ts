import { Injectable } from "@nestjs/common";
import type { SignUpAttempt } from "@/shared/authentication/sign-ups.js";
import { hashOfToken } from "@/shared/authentication/token-hash.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { AccountInvitationRepository } from "./ports/account-invitation.repository.js";
import {
  PlatformSwitches,
  type SignUpSwitches,
} from "./ports/platform-switches.js";

/** What the login and sign-up forms may offer. */
export interface Offer extends SignUpSwitches {
  readonly invitedEmail?: string;
}

/** Decides who was invited. */
@Injectable()
export class RegistrationService {
  constructor(
    private readonly invitations: AccountInvitationRepository,
    private readonly switches: PlatformSwitches,
    private readonly uow: UnitOfWork,
  ) {}

  /** Names the invited address only to whoever has the token of a usable invitation. */
  async offer(inviteToken?: string): Promise<Offer> {
    return this.uow.run(async () => {
      const switches = await this.switches.signUp();
      if (inviteToken === undefined) return switches;
      const invitedEmail = await this.addressBehind(inviteToken);
      return invitedEmail === undefined
        ? switches
        : { ...switches, invitedEmail };
    });
  }

  /** Whether somebody may come through a closed door: with the token of an invitation for this address. */
  async isInvited({ email, inviteToken }: SignUpAttempt): Promise<boolean> {
    if (inviteToken === undefined) return false;
    return this.uow.run(
      async () => (await this.addressBehind(inviteToken)) === email,
    );
  }

  /** Whoever has an account and no customer yet: while the switch is on, or when a super admin invited them. */
  async mayBecomeCustomer(userId: string): Promise<boolean> {
    return this.uow.run(
      async () =>
        (await this.switches.signUp()).registrationEnabled ||
        (await this.invitations.hasAccepted(userId)),
    );
  }

  private async addressBehind(token: string): Promise<string | undefined> {
    const invitation = await this.invitations.findUsableByToken(
      hashOfToken(token),
      new Date(),
    );
    return invitation?.state.email;
  }
}
