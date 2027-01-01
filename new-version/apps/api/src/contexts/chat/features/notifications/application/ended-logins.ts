import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { DeviceLogins } from "./ports/device-logins.js";
import {
  type DeviceLogin,
  PushRegistrations,
} from "./ports/push-registrations.js";

const AT_ONCE = 500;

/**
 * Forgets the browsers and phones whose login is over. It asks the database which ones these are, so an event that comes late or twice does no
 * harm. Until it ran, nothing is sent to them either: `Notifier` asks the same before it sends.
 */
@Injectable()
export class EndedLogins {
  constructor(
    private readonly registrations: PushRegistrations,
    private readonly logins: DeviceLogins,
    private readonly uow: UnitOfWork,
  ) {}

  /** Something changed about the logins of these people. Joins the transaction that is open. */
  async check(userIds: readonly string[]): Promise<void> {
    await this.uow.run(async () =>
      this.forget(await this.registrations.loginsOf(userIds)),
    );
  }

  /** Everybody: a login also ends by itself after some time, and nobody announces that. */
  async checkAll(): Promise<void> {
    let after: string | undefined;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one part after the other, each in a short transaction
      after = await this.uow.run(async () => this.checkPart(after));
    } while (after !== undefined);
  }

  /** Returns the last session of a part after which there can be more. */
  private async checkPart(
    after: string | undefined,
  ): Promise<string | undefined> {
    const part = await this.registrations.loginsAfter(after, AT_ONCE);
    await this.forget(part);
    return part.length === AT_ONCE ? part.at(-1)?.sessionId : undefined;
  }

  private async forget(logins: readonly DeviceLogin[]): Promise<void> {
    const ended = await this.logins.endedAmong(logins);
    if (ended.length > 0)
      await this.registrations.removeOfSessions(
        ended.map(({ sessionId }) => sessionId),
      );
  }
}
