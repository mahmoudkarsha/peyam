import { Injectable } from "@nestjs/common";
import type { ConfirmedPerson } from "@/shared/authentication/reauthentication.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { MailServerStore } from "@/shared/operator-settings/stores/mail-server-store.js";
import {
  checkedOrder,
  type MailOrder,
  type MailSettings,
  passwordChange,
  senderDomain,
  type StoredMailSettings,
} from "../domain/mail-settings.js";
import {
  type MailChange,
  MailSettingsChanges,
} from "./mail-settings-changes.js";
import { MailChannel } from "./ports/mail-channel.js";

/** Where the mail server comes from. The catcher is only on a developer's computer and in tests. */
export type MailSource = "CONSOLE" | "MAIL_CATCHER" | "NONE";

/** A mail server as the console shows it. */
export type ShownMailServer = MailSettings & { readonly hasPassword: boolean };

/** The mail server that counts. */
export interface MailOverview {
  readonly source: MailSource;
  readonly current: ShownMailServer | undefined;
  readonly updatedAt: Date | undefined;
}

/** The mail server of the platform. Every email that lets somebody into an account goes through it. */
@Injectable()
export class MailSettingsService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly stored: MailServerStore,
    private readonly services: ServiceSettings,
    private readonly channel: MailChannel,
    private readonly changes: MailSettingsChanges,
    private readonly uow: UnitOfWork,
  ) {}

  async get(): Promise<MailOverview> {
    return this.uow.run(async () => this.overview());
  }

  async save(by: ConfirmedPerson, sent: MailOrder): Promise<MailOverview> {
    const order = checkedOrder(sent);
    await this.channel.check(order.host);
    return this.change(by, async () => {
      const before = await this.find();
      const password = passwordChange(order, before);
      // When a password stays, everything that it belongs to stays too.
      await (password === "unchanged" && order.username !== undefined
        ? this.stored.changeSender(order.sender)
        : this.stored.replace(order));
      const isSameName = before?.username === order.username;
      return {
        action: "mail-settings.updated",
        details: {
          usernameChange: isSameName ? "unchanged" : "changed",
          passwordChange: password,
        },
      };
    });
  }

  /** Removes it: then nobody gets any email. */
  async reset(by: ConfirmedPerson): Promise<MailOverview> {
    return this.change(by, async () => {
      const before = await this.find();
      if (before === undefined) return undefined;
      await this.stored.remove();
      const had = before.username !== undefined;
      return {
        action: "mail-settings.reset",
        details: { passwordChange: had ? "removed" : "unchanged" },
      };
    });
  }

  /** Sends one email with these settings to whoever asks, and stores nothing. */
  async sendTest(by: ConfirmedPerson, sent: MailOrder): Promise<void> {
    const order = checkedOrder(sent);
    // The same rule as for saving: a stored password goes to no other server.
    await this.uow.run(async () => passwordChange(order, await this.find()));
    await this.channel.test(order, by);
  }

  private async change(
    by: ConfirmedPerson,
    work: MailChange<MailOverview>["work"],
  ): Promise<MailOverview> {
    return this.changes.make(by, {
      view: async () => this.overview(),
      work,
      describe,
      hostOf: ({ current }) => current?.host,
    });
  }

  private async overview(): Promise<MailOverview> {
    const stored = await this.find();
    if (stored !== undefined)
      return {
        source: "CONSOLE",
        current: { ...stored, hasPassword: stored.username !== undefined },
        updatedAt: stored.updatedAt,
      };
    const { catcher } = this.services;
    if (catcher === undefined)
      return { source: "NONE", current: undefined, updatedAt: undefined };
    const { host, port, sender } = catcher;
    return {
      source: "MAIL_CATCHER",
      current: { host, port, sender, hasPassword: false },
      updatedAt: undefined,
    };
  }

  private async find(): Promise<StoredMailSettings | undefined> {
    const stored = await this.stored.find();
    if (stored === undefined) return undefined;
    const { host, port, username, sender, updatedAt } = stored;
    return { host, port, username: username ?? undefined, sender, updatedAt };
  }
}

/** Without the username and the sender's address: both can be the email address of a person. */
function describe({ source, current }: MailOverview) {
  return {
    source,
    host: current?.host,
    port: current?.port,
    senderDomain: current && senderDomain(current.sender),
  };
}
