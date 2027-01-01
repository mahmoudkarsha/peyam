import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { SecretBox } from "@/shared/encryption/secret-box.js";
import { mailPasswordOf, type StoredMailServer } from "../stored-settings.js";

/** A mail server to store. */
export interface NewMailServer {
  readonly host: string;
  readonly port: number;
  /** With a password, or neither of them. */
  readonly username?: string | undefined;
  readonly password?: string | undefined;
  readonly sender: string;
}

/** The table `mail_settings`, which has at most one row. Every call is inside a transaction. */
@Injectable()
export class MailServerStore {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly box: SecretBox,
  ) {}

  /** As it is stored: the password is encrypted. `ServiceSettings.mailServerOf` opens it. */
  async find(): Promise<(StoredMailServer & { updatedAt: Date }) | undefined> {
    const [row] = await this.uow.query<
      StoredMailServer & { updated_at: Date | string }
    >(
      "select id, host, port, username, password_ciphertext, sender, updated_at from mail_settings",
    );
    if (row === undefined) return undefined;
    const { updated_at: updatedAt, ...server } = row;
    return { ...server, updatedAt: new Date(updatedAt) };
  }

  /** Forgets the earlier one with its password. A new row, because the password is bound to the ID of its own. */
  async replace(server: NewMailServer): Promise<void> {
    await this.remove();
    const id = randomUUIDv7();
    const { host, port, username, password, sender } = server;
    const sealed =
      password === undefined
        ? null
        : this.box.seal(password, mailPasswordOf(id));
    await this.uow.query(
      `insert into mail_settings (id, host, port, username, password_ciphertext, sender)
       values ($1, $2, $3, $4, $5, $6)`,
      [id, host, port, username ?? null, sealed, sender],
    );
  }

  /** The server, the account and the password stay. */
  async changeSender(sender: string): Promise<void> {
    await this.uow.query(
      "update mail_settings set sender = $1, updated_at = clock_timestamp()",
      [sender],
    );
  }

  async remove(): Promise<void> {
    await this.uow.query("delete from mail_settings");
  }
}
