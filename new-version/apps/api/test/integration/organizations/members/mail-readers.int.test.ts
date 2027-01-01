import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MailReaders } from "@/contexts/organizations/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import type { Member } from "../../../support/people.js";

let test: TestApp;
let readers: MailReaders;
let owner: Member;
let second: Member;
let member: Member;
beforeAll(async () => {
  test = await startApp({ receives: false });
  readers = test.app.get(MailReaders);
  owner = await test.people.member("owner");
  second = await test.people.member("owner", owner);
  await test.people.member("admin", owner);
  member = await test.people.member("member", owner);
  // Somebody of another organization, who must never be among them.
  await test.people.member("owner");
});
afterAll(async () => test.app.close());

const sorted = (ids: readonly string[]) => [...ids].sort();

describe("whom an area writes to", () => {
  it("are the owners, and never an admin", async () => {
    const found = await readers.owners(owner.organizationId);

    expect(found.map(({ userId }) => userId)).toEqual(
      sorted([owner.id, second.id]),
    );
    expect(found).toContainEqual({
      userId: owner.id,
      name: expect.any(String) as string,
      email: owner.email,
      locale: expect.any(String) as string,
    });
  });

  it("is one member, and nobody of another organization", async () => {
    const other = await test.people.organization();

    expect(await readers.member(owner.organizationId, member.id)).toMatchObject(
      { email: member.email },
    );
    expect(await readers.member(other, member.id)).toBeUndefined();
  });

  it("are all members, in parts", async () => {
    const first = await readers.membersAfter(
      owner.organizationId,
      undefined,
      3,
    );
    const rest = await readers.membersAfter(
      owner.organizationId,
      first.at(-1)?.userId,
      3,
    );

    expect([first.length, rest.length]).toEqual([3, 1]);
    const ids = [...first, ...rest].map(({ userId }) => userId);
    expect(new Set(ids).size).toBe(4);
    expect(ids).toEqual(sorted(ids));
  });
});

it("knows where somebody is a member, and what an organization is called", async () => {
  const other = await test.people.organization();
  await test.people.join(member, other, "member");

  expect(await readers.organizationsOf(member.id)).toEqual(
    sorted([owner.organizationId, other]),
  );
  expect(await readers.nameOf(other)).toBe("Acme");
  expect(await readers.nameOf(randomUUID())).toBeUndefined();
});
