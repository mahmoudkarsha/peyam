import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { EndedLogins } from "@/contexts/chat/features/notifications/application/ended-logins.js";
import { MessageNotifications } from "@/contexts/chat/features/notifications/application/message-notifications.js";
import { direct, write } from "../../../support/chat/chat.js";
import { ask } from "../../../support/operations/console.js";
import { sisterOrganization } from "../../../support/organizations/members.js";
import { type Member, PASSWORD, type Person } from "../../../support/people.js";
import {
  addPhone,
  type PushApp,
  registeredOf,
  secondDeviceOf,
  startPushApp,
  subscribe,
} from "../../../support/push/push-app.js";

let test: PushApp;
let admin: Person;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startPushApp({ receives: true });
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
});

const nothingIsLeftOf = async (who: Person) =>
  expect.poll(async () => registeredOf(who)).toEqual([]);
/** What goes out for a message to this person, whatever the jobs do. */
async function sentTo(who: Member, messageId: string) {
  test.push.takeOf();
  await test.app.get(MessageNotifications).send(who.organizationId, messageId, {
    until: new Date(Date.now() + 60_000).toISOString(),
  });
  return test.push.sent.filter(({ to }) => to.userId === who.id);
}

describe("a device is forgotten", () => {
  beforeEach(async () => {
    await subscribe(tom);
    await addPhone(tom);
  });

  it("when its person logs out, and only that one", async () => {
    const phone = await secondDeviceOf(test, tom);
    await addPhone(phone);

    await tom.post("/api/auth/sign-out").expect(200);

    await expect.poll(async () => registeredOf(tom)).toEqual(["ANDROID"]);
  });

  it("when its person ends the login from somewhere else", async () => {
    const phone = await secondDeviceOf(test, tom);

    await phone.post("/v1/me/sessions/revoke-others").expect(204);

    await nothingIsLeftOf(tom);
  });

  it("when the password changes", async () => {
    await tom
      .post("/api/auth/change-password", {
        currentPassword: PASSWORD,
        newPassword: "another-long-enough-password",
        revokeOtherSessions: true,
      })
      .expect(200);

    await nothingIsLeftOf(tom);
  });

  it("when an admin signs them out", async () => {
    await mia.delete(`/v1/members/${tom.id}/sessions`).expect(204);

    await nothingIsLeftOf(tom);
  });

  it("when they are blocked", async () => {
    await admin
      .post(`/v1/operations/users/${tom.id}/ban`, { reason: "Spam" })
      .expect(200);

    await nothingIsLeftOf(tom);
  });

  it("when they are removed from their only organization", async () => {
    await mia.delete(`/v1/members/${tom.id}`).expect(204);

    await nothingIsLeftOf(tom);
  });

  it("an hour after the login ended by its time", async () => {
    await ask(
      "update sessions set expires_at = now() - interval '1 second' where user_id = $1",
      [tom.id],
    );
    await subscribe(mia);

    await test.app.get(EndedLogins).checkAll();

    expect(await registeredOf(tom)).toEqual([]);
    expect(await registeredOf(mia)).toEqual(["WEB"]);
  });
});

describe("nothing is sent", () => {
  it("to a login that is over, also before the device is forgotten", async () => {
    await subscribe(tom);
    const { id } = await direct(mia, tom);
    const message = await write(mia, id, "Hello");
    expect(await sentTo(tom, message.id)).toHaveLength(1);

    await ask("delete from sessions where user_id = $1", [tom.id]);

    expect(await registeredOf(tom)).toEqual(["WEB"]);
    expect(await sentTo(tom, message.id)).toEqual([]);
  });

  it("of an organization that they left, while they stay in another one", async () => {
    await subscribe(tom);
    await sisterOrganization(mia.organizationId, tom.id);
    const { id } = await direct(mia, tom);
    const message = await write(mia, id, "Hello");

    await mia.delete(`/v1/members/${tom.id}`).expect(204);

    expect(await sentTo(tom, message.id)).toEqual([]);
    expect(await registeredOf(tom)).toEqual(["WEB"]);
  });

  it("of an organization that is suspended", async () => {
    await subscribe(tom);
    const { id } = await direct(mia, tom);
    const message = await write(mia, id, "Hello");

    await admin
      .post(`/v1/operations/organizations/${mia.organizationId}/suspend`, {
        reason: "Unpaid",
      })
      .expect(200);

    expect(await sentTo(tom, message.id)).toEqual([]);
    expect(await registeredOf(tom)).toEqual(["WEB"]);
  });
});
