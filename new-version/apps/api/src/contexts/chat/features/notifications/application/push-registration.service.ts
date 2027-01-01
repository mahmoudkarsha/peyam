import { Injectable } from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  UnauthenticatedError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import {
  PushDeviceNotFoundError,
  PushSubscriptionNotFoundError,
} from "../domain/notification.errors.js";
import type {
  BrowserKeys,
  PhonePlatform,
  PushTarget,
} from "../domain/push-registration.js";
import { BrowserPush, PhonePush } from "./ports/push-channel.js";
import { PushRegistrations } from "./ports/push-registrations.js";

/** What this server can do, for the apps. */
export interface PushSettings {
  readonly webPushEnabled: boolean;
  readonly webPushPublicKey?: string;
  readonly phonePushEnabled: boolean;
}

/** An address that was taken. */
export interface SavedRegistration {
  readonly id: string;
  readonly createdAt: Date;
}

/** Browsers and phones say here where their notifications go. Each belongs to the login that said it. */
@Injectable()
export class PushRegistrationService {
  constructor(
    private readonly registrations: PushRegistrations,
    private readonly browsers: BrowserPush,
    private readonly phones: PhonePush,
    private readonly uow: UnitOfWork,
  ) {}

  settings(): PushSettings {
    const { publicKey } = this.browsers;
    return {
      webPushEnabled: this.browsers.isOn,
      ...(publicKey !== undefined && { webPushPublicKey: publicKey }),
      phonePushEnabled: this.phones.isOn,
    };
  }

  /** @throws ValidationFailedError when we couldn't or mustn't send there. */
  async addBrowser(
    caller: PersonCaller,
    endpoint: string,
    keys: BrowserKeys,
  ): Promise<SavedRegistration> {
    const wrong = [
      ...(this.browsers.mayReach(endpoint) ? [] : ["endpoint"]),
      ...(this.browsers.canEncryptFor(keys) ? [] : ["keys"]),
    ];
    if (wrong.length > 0)
      throw new ValidationFailedError(
        wrong.map((field) => ({ field, code: "WRONG_FORMAT" })),
      );
    return this.save(caller, { platform: "WEB", address: endpoint, keys });
  }

  async addPhone(
    caller: PersonCaller,
    token: string,
    platform: PhonePlatform,
  ): Promise<SavedRegistration> {
    return this.save(caller, { platform, address: token });
  }

  /** @throws PushSubscriptionNotFoundError when it isn't one of theirs. */
  async removeBrowser({ id: userId }: PersonCaller, id: string): Promise<void> {
    const isGone = await this.uow.run(async () =>
      this.registrations.remove(userId, id, "BROWSER"),
    );
    if (!isGone) throw new PushSubscriptionNotFoundError();
  }

  /** @throws PushDeviceNotFoundError when it isn't one of theirs. */
  async removePhone({ id: userId }: PersonCaller, id: string): Promise<void> {
    const isGone = await this.uow.run(async () =>
      this.registrations.remove(userId, id, "PHONE"),
    );
    if (!isGone) throw new PushDeviceNotFoundError();
  }

  private async save(
    { id: userId, sessionId }: PersonCaller,
    target: PushTarget,
  ): Promise<SavedRegistration> {
    // Only a script has none, and it has no browser either.
    if (sessionId === undefined) throw new UnauthenticatedError();
    return this.uow.run(async () =>
      this.registrations.save({ userId, sessionId }, target),
    );
  }
}
