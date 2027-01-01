import { Injectable, Logger } from "@nestjs/common";

/** Somebody who wants an account while nobody may sign up. */
export interface SignUpAttempt {
  /** In small letters. */
  readonly email: string;
  /** The secret in the link of their invitation. */
  readonly inviteToken?: string | undefined;
}

/** An account that was made a moment ago. */
export interface NewAccount {
  readonly id: string;
  readonly email: string;
}

/** Whether somebody was invited, so that they may sign up although nobody else may. */
export type IsInvited = (attempt: SignUpAttempt) => Promise<boolean>;

/** Whether an account may begin as a customer of its own now. */
export type MayBecomeCustomer = (userId: string) => Promise<boolean>;

/**
 * Lets features decide who may sign up while that is switched off, and tells them about every new account. Without such a feature, nobody
 * can sign up then.
 */
@Injectable()
export class SignUps {
  private readonly logger = new Logger(SignUps.name);
  private readonly invitations: IsInvited[] = [];
  private readonly listeners: ((account: NewAccount) => Promise<void>)[] = [];

  private newCustomers: MayBecomeCustomer = async () => Promise.resolve(false);

  /** Called once, by the feature that knows the switch for new customers. Until then, nobody may. */
  letBecomeCustomersWith(mayBecome: MayBecomeCustomer): void {
    this.newCustomers = mayBecome;
  }

  async mayBecomeCustomer(userId: string): Promise<boolean> {
    return this.newCustomers(userId);
  }

  /** Called in `onModuleInit` of a feature that knows invitations. One that knows this one is enough. */
  letInWith(isInvited: IsInvited): void {
    this.invitations.push(isInvited);
  }

  /** Hears of every new account, also of those that our own code makes. */
  whenCreated(listener: (account: NewAccount) => Promise<void>): void {
    this.listeners.push(listener);
  }

  async isInvited(attempt: SignUpAttempt): Promise<boolean> {
    const answers = await Promise.all(
      this.invitations.map(async (isInvited) => isInvited(attempt)),
    );
    return answers.includes(true);
  }

  /** The account exists already, so a listener that fails can't undo it. It is only logged. */
  async tellCreated(account: NewAccount): Promise<void> {
    const told = await Promise.allSettled(
      this.listeners.map(async (listener) => listener(account)),
    );
    for (const result of told)
      if (result.status === "rejected")
        this.logger.error(
          { err: result.reason as unknown, userId: account.id },
          "a listener of new accounts failed",
        );
  }
}
