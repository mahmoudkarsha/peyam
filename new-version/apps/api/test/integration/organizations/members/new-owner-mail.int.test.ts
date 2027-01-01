import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import type { Member } from "../../../support/people.js";
import { newAddress } from "../../../support/sign-up.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

let owner: Member;
let kurdish: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
  kurdish = await test.people.member("owner", owner);
  await ask("update users set locale = 'ku' where id = $1", [kurdish.id]);
});

const SOON = { timeout: 10_000 };
/** The emails to somebody that are about a new owner with this address. */
const told = ({ email }: Member, about: string) =>
  test.emails.sent.filter(
    ({ to, text }) => to === email && text.includes(about),
  );
const everyOwnerHearsOf = async (email: string) => {
  await expect.poll(() => told(owner, email).length, SOON).toBe(1);
  await expect.poll(() => told(kurdish, email).length, SOON).toBe(1);
};

it("tells every owner in their language when somebody is added as an owner, and nobody else", async () => {
  const admin = await test.people.member("admin", owner);
  const stranger = await test.people.member("owner");
  const email = newAddress();
  await owner
    .post("/v1/members", {
      name: "Dilan",
      email,
      role: "OWNER",
      temporaryPassword: "a-temporary-password-42",
    })
    .expect(201);

  await everyOwnerHearsOf(email);
  const [[english], [inKurdish]] = [told(owner, email), told(kurdish, email)];
  expect(english?.subject).toBe('"Acme" has a new owner');
  expect(english?.text).toContain("Dilan");
  expect(english?.text).toContain("/administration/members");
  expect(inKurdish?.subject).toBe('Xwediyekî nû yê "Acme" heye');
  expect([...told(admin, email), ...told(stranger, email)]).toEqual([]);
});

it("tells them when a member becomes an owner, and not when somebody gets another role", async () => {
  const member = await test.people.member("member", owner);
  const become = async (role: string) =>
    owner.patch(`/v1/members/${member.id}`, { role }).expect(200);

  await become("ADMIN");
  await become("OWNER");
  await everyOwnerHearsOf(member.email);
  await become("OWNER");
  await become("MEMBER");

  expect(told(owner, member.email)).toHaveLength(1);
  expect(told(member, member.email)).toEqual([]);
});
