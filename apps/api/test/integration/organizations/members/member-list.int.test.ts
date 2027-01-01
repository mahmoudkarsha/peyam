import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import {
  outcomeOf,
  withHandle,
} from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

interface List {
  readonly items: { userId: string; name: string }[];
  readonly nextCursor?: string;
}

let test: TestApp;
let owner: Member;
let dilan: Member;
let azad: Member;
beforeAll(async () => {
  test = await startApp({ receives: false });
  owner = await test.people.member("owner");
  dilan = await test.people.member("admin", owner);
  azad = await test.people.member("member", owner);
  const names = [
    [owner.id, "Zana"],
    [dilan.id, "dilan"],
    [azad.id, "Azad"],
  ];
  for (const [id, name] of names)
    // oxlint-disable-next-line no-await-in-loop -- in their order
    await ask("update users set name = $2 where id = $1", [id, name]);
  await withHandle(owner.organizationId, azad.id, "Azad_42");
});
afterAll(async () => test.app.close());

const list = async (query = "") =>
  (await owner.get(`/v1/members${query}`).expect(200)).body as List;
const namesIn = async (query: string) =>
  (await list(query)).items.map(({ name }) => name);

describe("the list of members", () => {
  it("is in the order of the names, whatever their case, page by page", async () => {
    const first = await list("?limit=2");
    const rest = await list(
      `?limit=2&cursor=${encodeURIComponent(first.nextCursor ?? "")}`,
    );

    expect(first.items.map(({ name }) => name)).toEqual(["Azad", "dilan"]);
    expect(rest.items.map(({ name }) => name)).toEqual(["Zana"]);
    expect(rest).not.toHaveProperty("nextCursor");
  });

  it("finds a part of a name, a handle or an address, and one role", async () => {
    expect(await namesIn("?query=DIL")).toEqual(["dilan"]);
    expect(await namesIn("?query=azad_")).toEqual(["Azad"]);
    expect(await namesIn(`?query=${owner.email.slice(0, 20)}`)).toEqual([
      "Zana",
    ]);
    expect(await namesIn("?query=%25")).toEqual([]);
    expect(await namesIn("?role=ADMIN")).toEqual(["dilan"]);
  });

  it("says who makes groups: owners and admins always do", async () => {
    const answer = await owner.get(`/v1/members/${azad.id}`).expect(200);
    const admin = await owner.get(`/v1/members/${dilan.id}`).expect(200);

    expect(answer.body).toEqual({
      userId: azad.id,
      name: "Azad",
      handle: "Azad_42",
      role: "MEMBER",
      online: false,
      email: azad.email,
      createsGroups: false,
      joinedAt: expect.any(String) as string,
    });
    expect(admin.body).toMatchObject({ role: "ADMIN", createsGroups: true });
  });

  it("refuses a cursor that somebody made up", async () => {
    const answer = await owner.get("/v1/members?cursor=abc");

    expect(outcomeOf(answer)).toBe("400 VALIDATION_FAILED");
  });
});
