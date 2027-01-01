import { describe, expect, it } from "vitest";
import { DEVELOPMENT_ENCRYPTION_KEY } from "@/shared/encryption/encryption-keys.js";
import { validateEnv } from "./env.schema.js";

const RIGHT = {
  DATABASE_URL: "postgresql://app@localhost/peyam",
  MEMORY_CACHE_URL: "redis://localhost:6379",
  MEMORY_STORE_URL: "redis://localhost:6479",
  BETTER_AUTH_SECRET: "x".repeat(32),
  SECURITY_EVENTS_KEY: "y".repeat(32),
  PII_KEYS: `1:${Buffer.alloc(32, 7).toString("base64")}`,
  PII_KEY_CURRENT: "1",
  PUBLIC_URL: "https://api.example.com",
  WEB_ORIGIN: "https://web.example.com",
  PLATFORM_NAME: "Example Chat",
  S3_ENDPOINT: "http://storage:8333",
  S3_BUCKET: "files",
  S3_ACCESS_KEY: "key",
  S3_SECRET_KEY: "secret",
  OPERATIONS_CONSOLE_ORIGIN: "https://operations.example.com",
  ENVIRONMENT: "production",
};

const MEDIA_SERVER = {
  LIVEKIT_PUBLIC_URL: "https://media.example.com",
  LIVEKIT_URL: "http://livekit:7880",
  LIVEKIT_API_KEY: "key",
  LIVEKIT_API_SECRET: "z".repeat(32),
};

/** Settings of `.env.example`, which everybody can read. */
const EXAMPLE = {
  DATABASE_URL: "postgresql://peyam_app:local-only-db-app-password@db/peyam",
  BETTER_AUTH_SECRET: "local-only-better-auth-secret-for-development",
  ALLOW_PRIVATE_NETWORK: "true",
  MAIL_CATCHER: "localhost:1025",
  FILE_SCAN: "test",
  PII_KEYS: `1:${DEVELOPMENT_ENCRYPTION_KEY}`,
};

describe("the settings of .env.example", () => {
  it("are enough on a developer's computer", () => {
    const env = validateEnv({ ...RIGHT, ...EXAMPLE, ENVIRONMENT: "local" });

    expect(env.ALLOW_PRIVATE_NETWORK).toBe(true);
  });

  it.each(["production", "staging", "somewhere", undefined])(
    "are all refused when ENVIRONMENT is %s, also with NODE_ENV=development",
    (ENVIRONMENT) => {
      const settings = { ...RIGHT, ...EXAMPLE, NODE_ENV: "development" };

      expect(() => validateEnv({ ...settings, ENVIRONMENT })).toThrow(
        new Error(
          `Missing or wrong environment variables: ${Object.keys(EXAMPLE).join(", ")}`,
        ),
      );
    },
  );
});

describe("the settings of the app", () => {
  it("have no mail catcher, also when Compose passes an empty one", () => {
    const env = validateEnv({ ...RIGHT, MAIL_CATCHER: "" });

    expect(env.MAIL_CATCHER).toBeUndefined();
  });

  it("has no media server unless it is set, also when Compose passes empty ones", () => {
    const empty = { LIVEKIT_PUBLIC_URL: "", RECORDING_ENABLED: "" };

    for (const settings of [RIGHT, { ...RIGHT, ...empty }]) {
      const env = validateEnv(settings);
      expect(env.LIVEKIT_PUBLIC_URL).toBeUndefined();
      expect(env).toMatchObject({
        RECORDING_ENABLED: false,
        MAX_UPLOAD_MIB: 100,
      });
    }
  });

  it("takes a media server with its recorder, and another upload limit", () => {
    const settings = {
      ...MEDIA_SERVER,
      RECORDING_ENABLED: "true",
      MAX_UPLOAD_MIB: "250",
    };

    expect(validateEnv({ ...RIGHT, ...settings })).toMatchObject({
      LIVEKIT_PUBLIC_URL: "https://media.example.com",
      RECORDING_ENABLED: true,
      MAX_UPLOAD_MIB: 250,
    });
  });

  it("needs all of a switch that is on, and nothing of one that is off", () => {
    const empty = {
      LIVEKIT_URL: "http://livekit:7880",
      LIVEKIT_API_KEY: "",
      LIVEKIT_API_SECRET: "",
      TURN_URLS: "",
      TURN_SECRET: "",
      DISK_URGENT_PERCENT: "",
    };

    expect(validateEnv({ ...RIGHT, ...empty }).DISK_URGENT_PERCENT).toBe(90);
    const on = {
      LIVEKIT_PUBLIC_URL: MEDIA_SERVER.LIVEKIT_PUBLIC_URL,
      TURN_URLS: "turn:relay.example.com:3478?transport=udp",
    };
    expect(() => validateEnv({ ...RIGHT, ...empty, ...on })).toThrow(
      "Missing or wrong environment variables: LIVEKIT_API_KEY, LIVEKIT_API_SECRET, TURN_SECRET",
    );
  });

  it.each([
    { LIVEKIT_PUBLIC_URL: "wss://media.example.com" },
    { MAX_UPLOAD_MIB: "0" },
    { TURN_URLS: "relay.example.com" },
    { DISK_URGENT_PERCENT: "100" },
  ])("are refused with %j", (wrong) => {
    expect(() => validateEnv({ ...RIGHT, ...wrong })).toThrow(
      `Missing or wrong environment variables: ${Object.keys(wrong).join()}`,
    );
  });

  it("has the keys of the encryption ready", () => {
    expect(validateEnv(RIGHT).ENCRYPTION_KEYS.currentVersion).toBe(1);
  });

  it("has the sizes of the connection pools", () => {
    expect(validateEnv(RIGHT)).toMatchObject({
      DATABASE_POOL_SIZE: 10,
      LOGIN_POOL_SIZE: 5,
    });
    const own = { DATABASE_POOL_SIZE: "4", LOGIN_POOL_SIZE: "2" };
    expect(validateEnv({ ...RIGHT, ...own })).toMatchObject({
      DATABASE_POOL_SIZE: 4,
      LOGIN_POOL_SIZE: 2,
    });
  });

  it.each([
    ["a missing key", { PII_KEYS: undefined }, "PII_KEYS"],
    [
      "the key that everybody knows, in production",
      { PII_KEYS: `1:${DEVELOPMENT_ENCRYPTION_KEY}` },
      "PII_KEYS",
    ],
    ["a number without a key", { PII_KEY_CURRENT: "2" }, "PII_KEY_CURRENT"],
    [
      "private addresses in production",
      { ALLOW_PRIVATE_NETWORK: "true" },
      "ALLOW_PRIVATE_NETWORK",
    ],
    [
      "a mail catcher in production",
      { MAIL_CATCHER: "localhost:1025" },
      "MAIL_CATCHER",
    ],
    ["the test scanner in production", { FILE_SCAN: "test" }, "FILE_SCAN"],
    ["an unknown scanner", { FILE_SCAN: "none" }, "FILE_SCAN"],
    [
      "a mail catcher without a port",
      { MAIL_CATCHER: "localhost", ENVIRONMENT: "local" },
      "MAIL_CATCHER",
    ],
    ["a pool without a place", { LOGIN_POOL_SIZE: "0" }, "LOGIN_POOL_SIZE"],
    [
      "a size that is no number",
      { DATABASE_POOL_SIZE: "many" },
      "DATABASE_POOL_SIZE",
    ],
    [
      "keys of web push that don't belong together",
      {
        VAPID_PUBLIC_KEY: "B".repeat(87),
        VAPID_PRIVATE_KEY: "A".repeat(43),
        VAPID_SUBJECT: "mailto:push@example.test",
      },
      "VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY",
    ],
    [
      "one key of web push",
      { VAPID_PRIVATE_KEY: "A".repeat(43) },
      "VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT",
    ],
    ["a wrong contact", { VAPID_SUBJECT: "nobody" }, "VAPID_SUBJECT"],
    [
      "something else than a service account",
      { FCM_SERVICE_ACCOUNT: "{}" },
      "FCM_SERVICE_ACCOUNT",
    ],
    ["a short secret", { BETTER_AUTH_SECRET: "short" }, "BETTER_AUTH_SECRET"],
    [
      "a new secret without its number",
      { BETTER_AUTH_SECRETS: "n".repeat(32) },
      "BETTER_AUTH_SECRETS",
    ],
    [
      "a short new secret",
      { BETTER_AUTH_SECRETS: `2:${"n".repeat(32)},1:short` },
      "BETTER_AUTH_SECRETS",
    ],
  ])("refuses %s, and names only the variable", (_, wrong, name) => {
    expect(() => validateEnv({ ...RIGHT, ...wrong })).toThrow(
      new Error(`Missing or wrong environment variables: ${name}`),
    );
  });
});
