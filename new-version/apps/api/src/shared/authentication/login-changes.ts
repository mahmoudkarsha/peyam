import { Injectable, Logger } from "@nestjs/common";

/** Something changed about the logins of a person: one ended, or works in another organization now. */
export interface LoginChange {
  readonly userId: string;
  /** This login ended only because the same browser or phone got a new one, such as after a new password. */
  readonly renewedSessionId?: string;
}

/**
 * Tells about every login that ends or changes in this process, whatever address did it. For what has to know at once, such as live
 * connections: everything else asks with the next request. What an admin or a super admin ends is told by an event of their area.
 */
@Injectable()
export class LoginChanges {
  private readonly logger = new Logger(LoginChanges.name);
  private readonly listeners: ((change: LoginChange) => Promise<void>)[] = [];

  /** Called in `onModuleInit`. */
  whenChanged(listener: (change: LoginChange) => Promise<void>): void {
    this.listeners.push(listener);
  }

  /** After the transaction. The change is saved already, so a listener that fails can't undo it. It is only logged. */
  async tell(change: LoginChange): Promise<void> {
    const told = await Promise.allSettled(
      this.listeners.map(async (listener) => listener(change)),
    );
    for (const result of told)
      if (result.status === "rejected")
        this.logger.warn(
          { err: result.reason as unknown, userId: change.userId },
          "a listener of logins failed",
        );
  }
}
