import { randomUUIDv7 } from "node:crypto";
import { Client } from "pg";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import type { EncryptedColumn } from "@/shared/encryption/encrypted-columns.js";
import { DEVELOPMENT_ENCRYPTION_KEY } from "@/shared/encryption/encryption-keys.js";
import { startApp, type TestApp } from "../../support/app.js";
import { OWNER_DATABASE } from "../../support/databases.js";

const COLUMNS: EncryptedColumn[] = [];
vi.mock("@/shared/encryption/encrypted-columns.js", () => ({
  ENCRYPTED_COLUMNS: COLUMNS,
}));

const TABLE = "example.sealed_notes";
const KEYS = `1:${DEVELOPMENT_ENCRYPTION_KEY},2:${Buffer.alloc(32, 2).toString("base64")}`;
const owner = new Client({ connectionString: OWNER_DATABASE });
let test: TestApp;

beforeAll(async () => {
  test = await startApp({ receives: false });
  await owner.connect();
  await owner.query(`
    create table ${TABLE} (
      id uuid constraint sealed_notes_pkey primary key,
      value_ciphertext text not null
    );
    grant select, update on ${TABLE} to peyam_app;
  `);
});
afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});
afterAll(async () => {
  await owner.query(`drop table if exists ${TABLE}`);
  await owner.end();
  await test.app.close();
});

/** Runs the command as the server does, and returns what it logs. */
async function run(): Promise<Record<string, unknown>[]> {
  const lines: string[] = [];
  vi.spyOn(process.stdout, "write").mockImplementation((text) => {
    lines.push(String(text));
    return true;
  });
  vi.resetModules();
  await import("@/scripts/reencrypt.js");
  return lines.map((line) => JSON.parse(line) as Record<string, unknown>);
}

it("says that the older keys can go when nothing needs them", async () => {
  const logged = await run();

  expect(logged).toEqual([expect.objectContaining({ level: "INFO", left: 0 })]);
  expect(process.exitCode).not.toBe(1);
});

it("fails when a value can't be read, and names only its row", async () => {
  vi.stubEnv("PII_KEYS", KEYS);
  vi.stubEnv("PII_KEY_CURRENT", "2");
  COLUMNS.push({
    table: TABLE,
    column: "value_ciphertext",
    isPerOrganization: false,
  });
  const id = randomUUIDv7();
  await owner.query(`insert into ${TABLE} values ($1, 'v1:broken')`, [id]);

  const logged = await run();

  expect(logged).toEqual([
    expect.objectContaining({ level: "ERROR", unreadable: [id], left: 1 }),
    expect.objectContaining({ level: "ERROR", left: 1 }),
  ]);
  expect(JSON.stringify(logged)).not.toContain("broken");
  expect(process.exitCode).toBe(1);
});
