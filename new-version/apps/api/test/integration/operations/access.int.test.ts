import { permissionsOfMember, permissionsOfPerson } from "@peyam/authorization";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CallerFinder } from "@/shared/authentication/caller-finder.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ask, codeOf, OPERATIONS } from "../../support/operations/console.js";
import type { Person } from "../../support/people.js";
import type { Requests } from "../../support/requests.js";
import { call, type Operation } from "../contract/contract.js";
import {
  CONSOLE_OPERATIONS,
  REFUSED,
  type Refused,
  refusedCallers,
} from "./callers.js";

let test: TestApp;
let admin: Person;
const operations = CONSOLE_OPERATIONS;
let callers: Record<Refused, readonly [Requests, number]>;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
  callers = await refusedCallers(test);
});
afterAll(async () => test.app.close());

/** What each operation answers, one after the other. */
async function answersOf(
  who: Requests,
  chosen: readonly Operation[] = operations,
) {
  const answers: string[] = [];
  for (const operation of chosen) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other, or the app is too busy to answer
    const answer = await call(who, operation);
    answers.push(`${operation.id} ${String(answer.status)}`);
  }
  return answers;
}
const changes = operations.filter(({ method }) => method !== "get");

it("knows the operations of the contract", () => {
  expect(operations.length).toBeGreaterThan(20);
});

it.each(REFUSED)("refuses %s everywhere", async (who) => {
  const [as, status] = callers[who];

  expect(await answersOf(as)).toEqual(
    operations.map(({ id }) => `${id} ${String(status)}`),
  );
});

describe("a super admin", () => {
  it("needs for each operation the permission that the contract says, and no other", async () => {
    const find = CallerFinder.prototype.find.bind(test.app.get(CallerFinder));
    const all = permissionsOfPerson("super-admin");
    let given: readonly string[] = [];
    const spy = vi
      .spyOn(test.app.get(CallerFinder), "find")
      .mockImplementation(async (headers) => {
        const caller = await find(headers);
        return {
          ...caller,
          permissions: given,
          ownPermissions: given,
        } as typeof caller;
      });

    const wrong: string[] = [];
    for (const operation of operations) {
      const { id, need } = operation;
      given = all.filter((permission) => permission !== need);
      // oxlint-disable-next-line no-await-in-loop -- one after the other: they share what is given
      const without = await call(admin, operation);
      given = [need ?? ""];
      // oxlint-disable-next-line no-await-in-loop -- as above
      const alone = await call(admin, operation);
      if (codeOf(without) !== "FORBIDDEN" || codeOf(alone) === "FORBIDDEN")
        wrong.push(id);
    }
    spy.mockRestore();

    expect(wrong).toEqual([]);
  });

  it("has permissions that no role of an organization has", () => {
    const needs = new Set(operations.map(({ need }) => String(need)));
    const ofOwners = permissionsOfMember("owner").map(String);

    expect(needs.size).toBeGreaterThan(8);
    // An owner reads their own subscription. Here it means everybody's, so the console asks for the one of a super admin.
    expect(ofOwners.filter((permission) => needs.has(permission))).toEqual([
      "subscription:read",
    ]);
  });

  it("may do nothing with what the members have, also not with their recordings (ADR 0006)", () => {
    const ofMembers = /^(?:conversation|message|file|call|recording)/;

    expect(
      permissionsOfPerson("super-admin").filter((permission) =>
        ofMembers.test(permission),
      ),
    ).toEqual([]);
    expect(permissionsOfMember("admin")).not.toContain("recording:read");
    expect(permissionsOfMember("owner")).toContain("recording:read");
  });

  it("is refused once banned, also with a session that is open", async () => {
    const other = await test.people.superAdmin();
    await admin.post(`/v1/operations/users/${other.id}/ban`, {}).expect(200);

    const answers = await answersOf(other);

    expect(answers).toEqual(operations.map(({ id }) => `${id} 401`));
  });
});

describe("another website", () => {
  const sameLogin = (Origin?: string) => {
    const { header } = admin.get("/") as unknown as {
      header: Record<string, string>;
    };
    const { Cookie = "" } = header;
    return test.stranger({
      Cookie,
      ...(Origin === undefined ? {} : { Origin }),
    });
  };

  it.each([
    ["https://evil.example"],
    ["http://operations.test.evil.example"],
    [undefined],
  ])("changes nothing with the login of a super admin: %s", async (origin) => {
    const answers = await answersOf(sameLogin(origin), changes);

    expect(answers).toEqual(changes.map(({ id }) => `${id} 403`));
  });

  it("isn't allowed to read an answer", async () => {
    const answer = await sameLogin("https://evil.example").get(
      "/v1/operations/users",
    );
    const ours = await sameLogin(OPERATIONS).get("/v1/operations/users");

    expect(answer.get("Access-Control-Allow-Origin")).toBeUndefined();
    expect(ours.get("Access-Control-Allow-Origin")).toBe(OPERATIONS);
  });
});

it("lets nobody make themselves a super admin", async () => {
  const person = await test.people.person();
  const role = "super-admin";
  const tries: readonly [string, object][] = [
    ["/api/auth/update-user", { role }],
    ["/api/auth/admin/set-role", { userId: person.id, role }],
    ["/api/auth/admin/update-user", { userId: person.id, data: { role } }],
    [
      "/api/auth/sign-up/email",
      {
        email: `made-${person.id}@example.test`,
        password: "a-long-enough-password",
        name: "Made",
        role,
      },
    ],
  ];

  await Promise.all(tries.map(async ([path, body]) => person.post(path, body)));

  expect(
    await ask(
      "select id from users where role = 'super-admin' and (id = $1 or email = $2)",
      [person.id, `made-${person.id}@example.test`],
    ),
  ).toEqual([]);
});
