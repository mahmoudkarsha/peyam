import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { Delivery } from "../domain/delivery.js";
import type { PushNotice } from "../domain/push-notice.js";
import type {
  PushPlatform,
  PushRegistration,
} from "../domain/push-registration.js";
import { DeviceLogins } from "./ports/device-logins.js";
import { PushRegistrations } from "./ports/push-registrations.js";
import { PushChannels } from "./push-channels.js";

/** Some people who are told the same, each in their language. */
export interface Round {
  readonly organizationId: string;
  readonly userIds: readonly string[];
  readonly platforms: readonly PushPlatform[];
  /** In a second try: only those that failed before. */
  readonly only?: readonly string[] | undefined;
  readonly compose: (locale: Locale) => PushNotice;
}

/** Sends a notification to the browsers and phones of some people. */
@Injectable()
export class Notifier {
  constructor(
    private readonly registrations: PushRegistrations,
    private readonly logins: DeviceLogins,
    private readonly channels: PushChannels,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Only to logins that count now for this organization. Outside of a transaction, because push services can take seconds.
   *
   * @returns The IDs of the registrations that are worth another try.
   */
  async send(round: Round): Promise<string[]> {
    const { organizationId, compose } = round;
    const chosen = await this.chosen(round);
    const languages = await this.logins.languagesIn(organizationId, chosen);
    const results = await Promise.all(
      chosen.map(async (registration) => {
        const locale = languages.get(registration.sessionId);
        return locale === undefined
          ? undefined
          : this.sendOne(registration, compose(locale));
      }),
    );
    const idsWith = (wanted: Delivery) =>
      chosen.filter((_, at) => results[at] === wanted).map(({ id }) => id);
    await this.forget(idsWith("GONE"));
    return idsWith("LATER");
  }

  private async chosen({
    userIds,
    platforms,
    only,
  }: Round): Promise<PushRegistration[]> {
    if (userIds.length === 0 || platforms.length === 0) return [];
    const found = await this.uow.run(async () =>
      this.registrations.ofPeople(userIds, platforms),
    );
    return only === undefined
      ? found
      : found.filter(({ id }) => only.includes(id));
  }

  private async sendOne(
    registration: PushRegistration,
    notice: PushNotice,
  ): Promise<Delivery> {
    return this.channels.of(registration.platform).send(registration, notice);
  }

  private async forget(ids: readonly string[]): Promise<void> {
    if (ids.length > 0)
      await this.uow.run(async () => this.registrations.removeAll(ids));
  }
}
