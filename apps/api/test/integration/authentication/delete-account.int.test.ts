import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { asOwner } from "../../support/databases.js";
import { ask } from "../../support/operations/console.js";
import {
  profileOf,
  sisterOrganization,
  withHandle,
} from "../../support/organizations/members.js";
import { registeredOf, subscribe } from "../../support/push/push-app.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});
afterAll(async () => test.app.close());

/** Runs the command as an operator does, and returns what it prints. */
async function run(userId: string): Promise<string> {
  const printed: string[] = [];
  const print = (text: unknown) => {
    printed.push(String(text));
    return true;
  };
  vi.spyOn(process.stdout, "write").mockImplementation(print);
  vi.spyOn(process.stderr, "write").mockImplementation(print);
  vi.spyOn(process, "argv", "get").mockReturnValue(["node", "x", userId]);
  vi.resetModules();
  await import("@/scripts/delete-account.js");
  return printed.join("");
}

it("removes the profiles of the person everywhere, also where the organization waits for its removal", async () => {
  const owner = await test.people.member("owner");
  const member = await test.people.member("member", owner);
  const { organizationId } = owner;
  const deleted = await sisterOrganization(organizationId, owner.id);
  await ask(
    `insert into members (id, organization_id, user_id, role) values (gen_random_uuid(), $1, $2, 'member')`,
    [deleted, member.id],
  );
  await ask("update organizations set deleted_at = now() where id = $1", [
    deleted,
  ]);
  await withHandle(organizationId, member.id, "shero");
  await withHandle(deleted, member.id, "shero");
  await withHandle(organizationId, owner.id, "boss");
  await member.put(`/v1/me/contacts/${owner.id}`, {}).expect(204);
  await owner.put(`/v1/me/contacts/${member.id}`, {}).expect(204);
  await subscribe(member);

  const printed = await run(member.id);

  expect(printed).toContain(`Deleted the account ${member.id}`);
  expect(await profileOf(organizationId, member.id)).toBeUndefined();
  expect(await profileOf(deleted, member.id)).toBeUndefined();
  expect(await registeredOf(member)).toEqual([]);
  expect(
    await asOwner(
      organizationId,
      "select id from organizations.contacts where organization_id = $1",
      [organizationId],
    ),
  ).toEqual([]);
  expect(await profileOf(organizationId, owner.id)).toMatchObject({
    handle: "boss",
  });
});

it("refuses the only owner of an organization with others, and keeps everything", async () => {
  const owner = await test.people.member("owner");
  await test.people.member("member", owner);
  await withHandle(owner.organizationId, owner.id, "boss");

  expect(await run(owner.id)).toContain("ACCOUNT_OWNS_ORGANIZATION");

  expect(await profileOf(owner.organizationId, owner.id)).toBeDefined();
});
