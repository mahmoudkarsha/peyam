import { vi } from "vitest";
import { PurgeDeletedData } from "@/contexts/organizations/features/data-deletion/application/purge-deleted-data.js";
import { RemoveOrganizations } from "@/contexts/organizations/features/data-deletion/application/remove-organizations.js";
import { StandingReader } from "@/contexts/organizations/features/organization-standing/application/standing-reader.js";
import type { TestApp } from "../app.js";
import { asOwner } from "../databases.js";

export interface DeletionRow {
  readonly id: string;
  readonly completed_at: Date | null;
  readonly last_error: string | null;
  readonly claim_expires_at: Date | null;
}

/** What was asked for in an organization, the oldest first. */
export async function deletionsOf(
  organizationId: string,
): Promise<DeletionRow[]> {
  return asOwner<DeletionRow>(
    organizationId,
    "select * from organizations.deletions where organization_id = $1 order by requested_at, id",
    [organizationId],
  );
}

/** Whether it is in use, only switched off, or gone. */
export async function stateOf(
  organizationId: string,
): Promise<"in use" | "switched off" | "gone"> {
  const [row] = await asOwner<{ deleted_at: Date | null }>(
    organizationId,
    "select deleted_at from organizations where id = $1",
    [organizationId],
  );
  if (row === undefined) return "gone";
  return row.deleted_at === null ? "in use" : "switched off";
}

/** What the audit log says about the organization itself, the oldest first. */
export async function auditOf(organizationId: string) {
  return asOwner<{ action: string; actor_type: string; actor_id: string }>(
    organizationId,
    `select action, actor_type, actor_id, after from audit_log
     where about_id = $1::text and about_type = 'organization' order by id`,
    [organizationId],
  );
}

/** As if everything in the organization was deleted so many minutes ago. */
export async function deletedAgo(
  organizationId: string,
  minutes: number,
): Promise<void> {
  await asOwner(
    organizationId,
    `update organizations.deletions set requested_at = requested_at - make_interval(mins => $2)
     where organization_id = $1`,
    [organizationId, minutes],
  );
}

/** More days than any removal waits. */
const LONG_AGO_DAYS = 31;

/** As if a deleted organization was switched off long ago, and the worker took it away. What it stored is still there. */
export async function gone(
  test: TestApp,
  organizationId: string,
): Promise<void> {
  await asOwner(
    organizationId,
    "update organizations set deleted_at = deleted_at - make_interval(days => $2) where id = $1",
    [organizationId, LONG_AGO_DAYS],
  );
  await test.app.get(RemoveOrganizations).run();
}

/** The script that an operator runs. Returns what it printed. */
export async function restore(
  test: TestApp,
  ...args: string[]
): Promise<string> {
  const printed: string[] = [];
  const print = (text: unknown) => {
    printed.push(String(text));
    return true;
  };
  const spies = [
    vi.spyOn(process.stdout, "write").mockImplementation(print),
    vi.spyOn(process.stderr, "write").mockImplementation(print),
    vi.spyOn(process, "argv", "get").mockReturnValue(["node", "x", ...args]),
  ];
  vi.resetModules();
  await import("@/scripts/restore-organization.js");
  for (const spy of spies) spy.mockRestore();
  process.exitCode = undefined;
  // In place of the seconds that the API remembers a standing.
  for (const id of args) await test.app.get(StandingReader).forget(id);
  return printed.join("");
}

/** One pass of the work that a worker does every minute. */
export async function purge(test: TestApp): Promise<void> {
  await test.app.get(PurgeDeletedData).run();
}

/** As if a super admin had suspended it. */
export async function suspended(
  test: TestApp,
  organizationId: string,
): Promise<void> {
  await asOwner(
    organizationId,
    `insert into organizations.organization_standings (id, organization_id, suspended_at, suspended_reason)
     values (gen_random_uuid(), $1, now(), 'unpaid')`,
    [organizationId],
  );
  await test.app.get(StandingReader).forget(organizationId);
}
