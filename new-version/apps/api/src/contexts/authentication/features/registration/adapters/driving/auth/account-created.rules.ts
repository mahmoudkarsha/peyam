import { Injectable, type OnModuleInit } from "@nestjs/common";
import { SignUps } from "@/shared/authentication/sign-ups.js";
import { AccountInvitationService } from "../../../application/account-invitation.service.js";

/** What a new account uses up. */
@Injectable()
export class AccountCreatedRules implements OnModuleInit {
  constructor(
    private readonly signUps: SignUps,
    private readonly invitations: AccountInvitationService,
  ) {}

  onModuleInit(): void {
    this.signUps.whenCreated(async (account) =>
      this.invitations.useUp(account),
    );
  }
}
