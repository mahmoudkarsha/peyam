import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { OrganizationInvitationService } from "@/contexts/authentication/features/organization-invitations/application/organization-invitation.service.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask, entriesAbout } from "../../../support/operations/console.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";
import { links, newAddress } from "../../../support/sign-up.js";

const INVITATIONS = "/v1/organization-invitations";
const DAY_MS = 86_400_000;

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

let owner: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
});

interface Invitation {
  readonly id: string;
  readonly email: string;
  readonly status: string;
  readonly expiresAt: string;
}
const invite = async (who: Member, email: string, more: object = {}) =>
  who.post(INVITATIONS, { email, role: "MEMBER", ...more });
const made = async (email: string) =>
  (await invite(owner, email)).body as Invitation;
const listed = async (who: Member) =>
  ((await who.get(INVITATIONS).expect(200)).body as { items: Invitation[] })
    .items;
const tokenIn = (link: string) => link.split("/").at(-1) ?? "";
const inspect = async (link: string) =>
  test.stranger({}).post(`${INVITATIONS}/inspect`, { token: tokenIn(link) });

describe("inviting somebody", () => {
  it("emails a link in their language, and keeps only the hash of its secret", async () => {
    const email = newAddress();

    const answer = await invite(owner, email.toUpperCase(), { locale: "tr" });
    const [link = ""] = await links(test, email, 1);

    const invitation = answer.body as Invitation;
    expect(answer.status).toBe(201);
    expect(answer.get("Location")).toBe(`${INVITATIONS}/${invitation.id}`);
    expect(invitation).toMatchObject({ email, status: "PENDING" });
    expect(link).toMatch(/^http:\/\/web\.test\/invite\/[\w-]{43}$/);
    const token = tokenIn(link);
    const kept = [
      answer.body as unknown,
      await ask("select * from invitations where id = $1", [invitation.id]),
      await entriesAbout(invitation.id),
    ];
    expect(JSON.stringify(kept)).not.toContain(token);
    expect(JSON.stringify(kept[2])).not.toContain(email);
    const sent = test.emails.sent.find(({ to }) => to === email);
    expect(sent?.subject).toBe(
      "Example Chat üzerinde bir kuruluşa davet edildiniz",
    );
    expect(sent?.text).toContain('"Mia Test" sizi Example Chat');
  });

  it("is for owners and admins, but nobody invites an owner", async () => {
    const admin = await test.people.member("admin", owner);
    const member = await test.people.member("member", owner);

    const answers = [
      await invite(admin, newAddress(), { role: "ADMIN" }),
      await invite(owner, newAddress(), { role: "OWNER" }),
      await invite(member, newAddress()),
      await member.get(INVITATIONS),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "201",
      "400 VALIDATION_FAILED",
      "403 FORBIDDEN",
      "403 FORBIDDEN",
    ]);
  });

  it("is refused for somebody who is in the organization, or in one of another customer", async () => {
    const colleague = await test.people.member("member", owner);
    const other = await test.people.member("member");

    expect(outcomeOf(await invite(owner, colleague.email))).toBe(
      "409 MEMBER_EXISTS",
    );
    expect(outcomeOf(await invite(owner, other.email))).toBe(
      "409 ACCOUNT_IN_OTHER_CUSTOMER",
    );
    expect(await listed(owner)).toEqual([]);
  });

  it("makes one with a repeated key, and refuses the key for somebody else", async () => {
    const email = newAddress();
    const again = async (address: string) =>
      owner
        .post(INVITATIONS, { email: address, role: "MEMBER" })
        .set("Idempotency-Key", "one");

    const [first, second] = [await again(email), await again(email)];

    expect(second.body).toEqual(first.body);
    expect(await listed(owner)).toHaveLength(1);
    expect(outcomeOf(await again(newAddress()))).toBe(
      "409 IDEMPOTENCY_KEY_REUSED",
    );
  });

  it("again ends the first one", async () => {
    const email = newAddress();
    const first = await made(email);
    // An invitation that ends before its email went out sends none.
    await links(test, email, 1);
    const second = await made(email);
    const [firstLink = "", secondLink = ""] = await links(test, email, 2);

    expect((await listed(owner)).map(({ id }) => id)).toEqual([second.id]);
    expect((await inspect(firstLink)).body).toMatchObject({
      status: "REVOKED",
    });
    expect((await inspect(secondLink)).body).toMatchObject({
      status: "PENDING",
      accountExists: false,
    });
    expect((await entriesAbout(first.id)).at(-1)?.action).toBe(
      "invitation.revoked",
    );
  });
});

describe("an invitation that waits", () => {
  it("is sent again with a new link and 7 more days, also when its time was over", async () => {
    const email = newAddress();
    const { id } = await made(email);
    const [before = ""] = await links(test, email, 1);
    await ask("update invitations set expires_at = now() where id = $1", [id]);
    expect(await listed(owner)).toMatchObject([{ status: "EXPIRED" }]);

    const answer = await owner.post(`${INVITATIONS}/${id}/renew`).expect(200);

    const [, after = ""] = await links(test, email, 2);
    const { expiresAt } = answer.body as Invitation;
    expect(Date.parse(expiresAt) - Date.now()).toBeGreaterThan(6 * DAY_MS);
    expect((await inspect(before)).status).toBe(404);
    expect((await inspect(after)).body).toMatchObject({ status: "PENDING" });
  });

  it("is revoked once", async () => {
    const { id } = await made(newAddress());
    const revoke = async () => owner.post(`${INVITATIONS}/${id}/revoke`);

    expect((await revoke()).status).toBe(204);

    expect(outcomeOf(await revoke())).toBe(
      "404 ORGANIZATION_INVITATION_NOT_FOUND",
    );
    expect(await listed(owner)).toEqual([]);
  });

  it("is seen and changed by nobody of another organization", async () => {
    const { id } = await made(newAddress());
    const other = await test.people.member("owner");

    expect(await listed(other)).toEqual([]);
    for (const what of ["renew", "revoke"])
      expect(
        // oxlint-disable-next-line no-await-in-loop -- one after the other
        outcomeOf(await other.post(`${INVITATIONS}/${id}/${what}`)),
      ).toBe("404 ORGANIZATION_INVITATION_NOT_FOUND");

    expect(await listed(owner)).toMatchObject([{ id, status: "PENDING" }]);
  });

  it("is deleted 30 days after its end", async () => {
    const [old, newer] = [await made(newAddress()), await made(newAddress())];
    const end = async (id: string, days: number) =>
      ask(
        "update invitations set expires_at = now() - make_interval(days => $2) where id = $1",
        [id, days],
      );
    await end(old.id, 31);
    await end(newer.id, 29);

    await test.app.get(OrganizationInvitationService).deleteOld(new Date());

    expect((await listed(owner)).map(({ id }) => id)).toEqual([newer.id]);
  });
});
