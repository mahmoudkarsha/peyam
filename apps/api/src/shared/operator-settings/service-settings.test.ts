import { randomBytes } from "node:crypto";
import { expect, it } from "vitest";
import { readEncryptionKeys } from "@/shared/encryption/encryption-keys.js";
import type { EncryptionKeys } from "@/shared/encryption/encryption-keys.js";
import { SecretBox } from "@/shared/encryption/secret-box.js";
import type { MailServer } from "@/shared/email/mail-server.js";
import { mailCatcherAt } from "@/shared/email/mail-catcher.js";
import type { LiveSettings } from "./live-settings.js";
import { ServiceSettings } from "./service-settings.js";
import { mailPasswordOf, type StoredSettings } from "./stored-settings.js";

const boxWithNewKey = () =>
  new SecretBox(
    readEncryptionKeys(
      {
        PII_KEYS: `1:${randomBytes(32).toString("base64")}`,
        PII_KEY_CURRENT: "1",
      },
      { isOnServer: false },
    ) as EncryptionKeys,
  );
const box = boxWithNewKey();
const CATCHER = mailCatcherAt("mailpit:1025") as MailServer;
const NOTHING: StoredSettings = { limits: {}, mail: null };
const MAIL = {
  id: "1",
  host: "mail.example.com",
  port: 587,
  username: "mailer",
  password_ciphertext: box.seal("smtp-secret", mailPasswordOf("1")),
  sender: "a@b.example",
};

const settings = (
  stored: Partial<StoredSettings>,
  { key = box, catcher }: { key?: SecretBox; catcher?: MailServer } = {},
) =>
  new ServiceSettings(
    { stored: { ...NOTHING, ...stored } } as LiveSettings,
    key,
    catcher,
  );

it("has nothing while nothing is stored", () => {
  expect(settings({}).mailServer()).toBeUndefined();
});

it("sends to the catcher of a developer's computer while no mail server is stored", () => {
  const mailServer = settings({}, { catcher: CATCHER }).mailServer();

  expect(mailServer).toMatchObject({
    host: "mailpit",
    port: 1025,
    isFromConsole: false,
  });
});

it("uses what is stored, and not the catcher", () => {
  const both = settings({ mail: MAIL }, { catcher: CATCHER });

  expect(both.mailServer()).toEqual({
    host: "mail.example.com",
    port: 587,
    user: "mailer",
    password: "smtp-secret",
    sender: "a@b.example",
    isFromConsole: true,
  });
});

it("never falls back to the catcher when the password can't be read", () => {
  const broken = settings(
    { mail: MAIL },
    { key: boxWithNewKey(), catcher: CATCHER },
  );

  expect(() => broken.mailServer()).toThrow("mail_settings");
});
