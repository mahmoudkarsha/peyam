import { createHash } from "node:crypto";
import { Client } from "pg";
import { expect } from "vitest";
import { OPERATOR_DATABASE } from "../databases.js";

/** The address of the operations console, as a browser sends it from there. */
export const OPERATIONS = "http://operations.test";

/** Asks the database as an operator, whom row-level security doesn't hold back. */
export async function ask<Row extends object = Record<string, unknown>>(
  sql: string,
  values: readonly unknown[] = [],
): Promise<Row[]> {
  const client = new Client({ connectionString: OPERATOR_DATABASE });
  await client.connect();
  try {
    return (await client.query<Row>(sql, [...values])).rows;
  } finally {
    await client.end();
  }
}

/** An entry of the audit log. */
export interface AuditRow {
  readonly action: string;
  readonly actor_id: string;
  readonly organization_id: string | null;
  readonly in_console: boolean;
  readonly before: Record<string, unknown> | null;
  /** The entry's details. */
  readonly after: Record<string, unknown> | null;
}

/** Every column of the entries about this target, the oldest first. */
export const entriesAbout = async (targetId: string) =>
  ask<AuditRow>("select * from audit_log where about_id = $1 order by id", [
    targetId,
  ]);

/** Those about a customer itself, without the ones about its subscription. */
export const entriesAboutCustomer = async (customerId: string) =>
  (await entriesAbout(customerId)).filter(({ action }) =>
    action.startsWith("customer."),
  );

/** The same for what somebody did. */
export const entriesBy = async (actorId: string) =>
  ask<AuditRow>("select * from audit_log where actor_id = $1 order by id", [
    actorId,
  ]);

/** Runs `meanwhile` while another super admin is in the middle of changing `what`. */
export async function whileChanged(
  what: string,
  meanwhile: () => Promise<void>,
): Promise<void> {
  const other = new Client({ connectionString: OPERATOR_DATABASE });
  await other.connect();
  try {
    await other.query("select pg_advisory_lock(hashtextextended($1, 0))", [
      `operations:${what}`,
    ]);
    await meanwhile();
  } finally {
    await other.end();
  }
}

/** The code of a refusal. */
export const codeOf = ({ body }: { readonly body: unknown }) =>
  (body as { code?: string }).code;

/** The statuses of answers whose order nobody knows, from the lowest. */
export const statuses = (answers: readonly { status: number }[]) =>
  answers.map(({ status }) => status).toSorted((a, b) => a - b);

/** A fingerprint for the message of a failing test, never the secret itself. */
const fingerprint = (text: string) =>
  createHash("sha256").update(text).digest("hex").slice(0, 8);

/** Fails when the secret is anywhere in these places, whatever their shape. */
export function expectNowhere(
  secret: string,
  ...places: readonly unknown[]
): void {
  expect(secret.length).toBeGreaterThan(5);
  for (const place of places)
    expect(
      JSON.stringify(place).includes(secret),
      `the secret ${fingerprint(secret)}`,
    ).toBe(false);
}
