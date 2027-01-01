import "reflect-metadata";
import { vi } from "vitest";
import { DEVELOPMENT_ENCRYPTION_KEY } from "@/shared/encryption/encryption-keys.js";
import { APP_DATABASE, REDIS } from "./databases.js";

/** The settings of the app in tests. They are here before a test imports the app. */
const SETTINGS = {
  ENVIRONMENT: "local",
  DATABASE_URL: APP_DATABASE,
  MEMORY_CACHE_URL: REDIS,
  MEMORY_STORE_URL: REDIS,
  BETTER_AUTH_SECRET: "test-only-secret-with-enough-characters",
  SECURITY_EVENTS_KEY: "test-only-key-with-enough-characters!",
  PII_KEYS: `1:${DEVELOPMENT_ENCRYPTION_KEY}`,
  PII_KEY_CURRENT: "1",
  PUBLIC_URL: "http://api.test",
  WEB_ORIGIN: "http://web.test",
  PLATFORM_NAME: "Example Chat",
  S3_ENDPOINT: "http://storage.test:8333",
  S3_BUCKET: "files",
  S3_ACCESS_KEY: "test-only-key",
  S3_SECRET_KEY: "test-only-secret",
  FILE_SCAN: "test",
  OPERATIONS_CONSOLE_ORIGIN: "http://operations.test",
  CORS_ORIGINS: "http://web.test,http://operations.test",
  MAIL_CATCHER: "mail.test:1025",
  LOG_LEVEL: "error",
};

for (const [name, value] of Object.entries(SETTINGS)) vi.stubEnv(name, value);
