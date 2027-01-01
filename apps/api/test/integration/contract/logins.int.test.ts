import {
  memberRoles,
  type Permission,
  permissionsOfMember,
} from "@newstarters/talk-authorization";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isForMembers } from "@/shared/authorization/member-permissions.js";
import { startApp, type TestApp } from "../../support/app.js";
import { type Requests, WEB } from "../../support/requests.js";
import {
  call,
  type Need,
  type Operation,
  operationsOfContract,
} from "./contract.js";

type Role = keyof typeof memberRoles;
const ROLES = Object.keys(memberRoles) as Role[];

/** These tests ask every operation there is, one after the other, and more with each new feature. */
const WALK = { timeout: 60_000 };

/** The media server signs what it sends, and never logs in: test/integration/calls has its tests. */
const isSigned = ({ logins }: Operation) => logins.join() === "mediaServer";
const operations = operationsOfContract().filter((each) => !isSigned(each));
const closed = operations.filter(({ logins }) => logins.length > 0);
const open = operations.filter(({ logins }) => logins.length === 0);

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

/** Which of these operations refuse the login, as `listCustomers 403 FORBIDDEN`. */
const refusedBy = async (who: Requests, chosen: readonly Operation[]) => {
  const refused: string[] = [];
  for (const operation of chosen) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other, or the app is too busy to answer
    const answer = await call(who, operation);
    const { status } = answer;
    // Whoever is stopped by it was never asked who they are, so it would look as if they got in.
    if (status === 429) throw new Error(`Too fast at ${operation.id}`);
    const { code = "" } = (answer.body ?? {}) as { code?: string };
    if (status === 401 || status === 403)
      refused.push(`${operation.id} ${String(status)} ${code}`);
  }
  return refused;
};
/** Whether it is only for somebody who works in an organization. */
const isInOrganization = ({ need, ofConsole }: Operation) =>
  need === "organization" || (!ofConsole && isForMembers(need as Permission));
/** What a session without an organization hears. */
const codeFor = (operation: Operation) =>
  isInOrganization(operation) ? "NO_ORGANIZATION" : "FORBIDDEN";

describe("the contract", () => {
  it("says of every operation what it needs, in one of the usual sentences", () => {
    const fits = ({ need, logins }: Operation) =>
      need !== undefined && (need === "nothing") === (logins.length === 0);

    expect(operations.length).toBeGreaterThan(30);
    expect(
      operations.filter((each) => !fits(each)).map(({ id }) => id),
    ).toEqual([]);
  });

  it("lets browsers and phones in at the same operations", () => {
    expect(
      closed.filter(({ logins }) => logins.join() !== "session,bearer"),
    ).toEqual([]);
  });
});

describe("without a login", WALK, () => {
  it("everything is refused, except where the contract says it is public (AUTHN-03b)", async () => {
    expect(await refusedBy(test.stranger({ Origin: WEB }), closed)).toEqual(
      closed.map(({ id }) => `${id} 401 UNAUTHENTICATED`),
    );
  });

  it("what is public is open", async () => {
    expect(open).not.toEqual([]);
    expect(await refusedBy(test.stranger({ Origin: WEB }), open)).toEqual([]);
  });
});

describe("a session", WALK, () => {
  it("without an organization reaches only what belongs to the person", async () => {
    const refused = await refusedBy(await test.people.person(), closed);

    expect(refused).toEqual(
      closed
        .filter(({ need }) => need !== "login")
        .map((each) => `${each.id} 403 ${codeFor(each)}`),
    );
  });

  it.each(ROLES)("of the role %s reaches what its role may", async (role) => {
    const may: readonly (Need | undefined)[] = [
      "login",
      "organization",
      ...permissionsOfMember(role),
    ];

    const refused = await refusedBy(await test.people.member(role), closed);

    expect(refused).toEqual(
      closed
        .filter(({ need, ofConsole }) => ofConsole || !may.includes(need))
        .map(({ id }) => `${id} 403 FORBIDDEN`),
    );
  });

  it("of a super admin reaches the operations console, and nothing of an organization", async () => {
    const refused = await refusedBy(await test.people.superAdmin(), closed);

    expect(refused).toEqual(
      closed
        .filter(isInOrganization)
        .map(({ id }) => `${id} 403 NO_ORGANIZATION`),
    );
  });
});
