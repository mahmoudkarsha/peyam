import { randomUUIDv7 } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { ENCRYPTED_COLUMNS } from "@/shared/encryption/encrypted-columns.js";
import {
  DEVELOPMENT_ENCRYPTION_KEY,
  EncryptionKeys,
} from "@/shared/encryption/encryption-keys.js";
import { reencryptDatabase } from "@/shared/encryption/reencrypt-command.js";
import { SecretBox } from "@/shared/encryption/secret-box.js";
import { LiveSettings } from "@/shared/operator-settings/live-settings.js";
import { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { mailPasswordOf } from "@/shared/operator-settings/stored-settings.js";
import { startApp, type TestApp } from "../../support/app.js";
import { APP_DATABASE } from "../../support/databases.js";

/** The app knows both keys and writes with the old one, as before a change of keys. */
const SECOND = vi.hoisted(() => {
  const key = Buffer.alloc(32, 2).toString("base64");
  // oxlint-disable-next-line node/no-process-env -- the test's own setup put the first key there
  vi.stubEnv("PII_KEYS", `${process.env["PII_KEYS"] ?? ""},2:${key}`);
  return key;
});

let test: TestApp;
let pool: Pool;
beforeAll(async () => {
  test = await startApp({ receives: false });
  pool = test.app.get<Pool>(AUTH_POOL);
});
afterAll(async () => {
  await pool.query("delete from mail_settings");
  await test.app.close();
});

it("writes the password of the mail server again with the new key", async () => {
  const box = test.app.get(SecretBox);
  const mail = randomUUIDv7();
  await pool.query(
    "insert into mail_settings (id, host, port, username, password_ciphertext, sender) values ($1, 'm.example', 587, 'm', $2, 'a@b.example')",
    [mail, box.seal("smtp-secret", mailPasswordOf(mail))],
  );

  await reencryptDatabase({
    databaseUrl: APP_DATABASE,
    keys: new EncryptionKeys(
      new Map([
        [1, Buffer.from(DEVELOPMENT_ENCRYPTION_KEY, "base64")],
        [2, Buffer.from(SECOND, "base64")],
      ]),
      2,
    ),
    columns: ENCRYPTED_COLUMNS,
  });

  const { rows } = await pool.query<{ sealed: string }>(
    "select password_ciphertext as sealed from mail_settings",
  );
  expect(rows.map(({ sealed }) => sealed.slice(0, 2))).toEqual(["2:"]);
  await test.app.get(LiveSettings).refresh();
  expect(test.app.get(ServiceSettings).mailServer()?.password).toBe(
    "smtp-secret",
  );
});
