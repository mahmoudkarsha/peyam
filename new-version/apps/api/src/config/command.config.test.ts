import { afterEach, expect, it, vi } from "vitest";
import { commandSettings } from "./command.config.js";

const ENVIRONMENT_OF_COMPOSE = {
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
  // The setup of the tests has other values for these two, and production refuses them
  MAIL_CATCHER: "",
  FILE_SCAN: "clamav",
  // As Compose passes settings that aren't there
  BETTER_AUTH_SECRETS: "",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

it("gives a command no empty settings, and the checked ones", () => {
  for (const [name, value] of Object.entries(ENVIRONMENT_OF_COMPOSE))
    vi.stubEnv(name, value);

  const settings = commandSettings();

  expect(settings.get("MAIL_CATCHER", { infer: true })).toBeUndefined();
  expect(settings.get("BETTER_AUTH_SECRETS", { infer: true })).toBeUndefined();
  expect(settings.get("ENCRYPTION_KEYS", { infer: true })).toMatchObject({
    currentVersion: 1,
  });
});
