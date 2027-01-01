import { Injectable, type OnModuleInit } from "@nestjs/common";
import {
  SignUps,
  type SignUpAttempt,
} from "@/shared/authentication/sign-ups.js";
import { answerNotBefore } from "../../../../../shared/answer-pace.js";
import { RegistrationService } from "../../../application/registration.service.js";

/**
 * Who may sign up while that is switched off. Everybody else gets the same answer after the same time, whether the address has an
 * account or an invitation.
 */
@Injectable()
export class SignUpRules implements OnModuleInit {
  constructor(
    private readonly signUps: SignUps,
    private readonly registration: RegistrationService,
  ) {}

  onModuleInit(): void {
    this.signUps.letInWith(async (attempt) => this.isInvited(attempt));
    this.signUps.letBecomeCustomersWith(async (userId) =>
      this.registration.mayBecomeCustomer(userId),
    );
  }

  private async isInvited(attempt: SignUpAttempt): Promise<boolean> {
    const startedAt = Date.now();
    const isInvited = await this.registration.isInvited(attempt);
    // As long as a sign-up that goes on.
    if (!isInvited) await answerNotBefore(startedAt);
    return isInvited;
  }
}
