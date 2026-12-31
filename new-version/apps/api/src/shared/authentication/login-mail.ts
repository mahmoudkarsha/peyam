import { Logger } from "@nestjs/common";
import type { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Outbox } from "@/shared/messaging/outbox.js";
import type { LoginMail } from "./auth.js";

/** The job that sends one email of the login. Its link opens an account, so the job is a secret (DES-MAIL-05c). */
export const SEND_LOGIN_EMAIL = "send-login-email";

/** What the job knows. Who gets the email is looked up when it is sent, so no address waits in the queue. */
export interface LoginEmailJob {
  readonly email: "confirm-address" | "reset-password";
  readonly url: string;
}

/** Saves each email of the login as a job (DES-MAIL-03a). */
export class OutboxLoginMail implements LoginMail {
  private readonly logger = new Logger(OutboxLoginMail.name);

  constructor(
    private readonly uow: UnitOfWork,
    private readonly outbox: Outbox,
  ) {}

  confirmAddress(userId: string, url: string): void {
    this.save(userId, { email: "confirm-address", url });
  }

  resetPassword(userId: string, url: string): void {
    this.save(userId, { email: "reset-password", url });
  }

  /** Nobody waits for it. An answer that takes longer would say that the address has an account. */
  private save(subject: string, data: LoginEmailJob): void {
    this.uow
      .run(async () =>
        this.outbox.add({ kind: "job", name: SEND_LOGIN_EMAIL, subject, data }),
      )
      .catch((error: unknown) => {
        this.logger.error(
          { err: error, subject, email: data.email },
          "an email couldn't be saved",
        );
      });
  }
}
