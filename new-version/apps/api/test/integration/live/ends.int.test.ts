import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { LiveConnections } from "@/shared/live/connections/live-connections.js";
import { LiveTimes } from "@/shared/live/live-times.js";
import { statementsOf } from "../../support/count-queries.js";
import { connect, type LiveClient } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { type Member, PASSWORD, type Person } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

/* Only the time of the check every minute is longer than a test: whoever is out here heard it from an event. */

/** As the area `organizations` will announce them. */
class SessionsEnded {
  constructor(
    readonly userIds: readonly string[],
    readonly reason: string,
  ) {}
}
class MemberLeft {
  readonly leftAt = new Date().toISOString();
  constructor(
    readonly organizationId: string,
    readonly userId: string,
  ) {}
}

let test: LiveApp;
let pool: Pool;
let admin: Person;
beforeAll(async () => {
  test = await startLiveApp(
    Object.assign(new LiveTimes(), { checkMs: 10 * 60_000 }),
  );
  pool = test.app.get<Pool>(AUTH_POOL);
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const connected = async (who: Member) => connect(test.address, who);
/** The same person on another device. */
async function secondDeviceOf(member: Member): Promise<Member> {
  const stranger = test.stranger({ Origin: WEB });
  const answer = await stranger
    .post("/api/auth/sign-in/email", {
      email: member.email,
      password: PASSWORD,
    })
    .expect(200);
  const cookie = (answer.get("Set-Cookie") ?? [])
    .map((line) => line.split(";", 1)[0])
    .join("; ");
  const device = {
    ...member,
    ...test.stranger({ Origin: WEB, Cookie: cookie }),
  };
  const { organizationId } = member;
  await device
    .post("/api/auth/organization/set-active", { organizationId })
    .expect(200);
  return device;
}
const staysIn = async (client: LiveClient) => {
  const answer = await client.send("NOBODY_SEND", {});
  expect(answer.ok).toBe(false);
  expect(client.of("ENDED")).toEqual([]);
  client.leave();
};
const announce = async (event: object) =>
  test.app.get(EventPublisher).publish([event]);

describe("a connection ends at once", () => {
  it("when its own device is signed out, and no other one", async () => {
    const mia = await test.people.member("member");
    const [here, there] = [
      await connected(mia),
      await connected(await secondDeviceOf(mia)),
    ];

    await mia.post("/api/auth/sign-out").expect(200);

    expect(await here.ended()).toEqual({ reason: "SIGNED_OUT" });
    await staysIn(there);
  });

  it("when its person ends the login from another device", async () => {
    const mia = await test.people.member("member");
    const phone = await secondDeviceOf(mia);
    const [here, there] = [await connected(mia), await connected(phone)];

    await mia.post("/v1/me/sessions/revoke-others").expect(204);

    expect(await there.ended()).toEqual({ reason: "SIGNED_OUT" });
    await staysIn(here);
  });

  it("when the password is changed: the others for good, and the own one to connect again", async () => {
    const mia = await test.people.member("member");
    const phone = await secondDeviceOf(mia);
    const [here, there] = [await connected(mia), await connected(phone)];

    await mia
      .post("/api/auth/change-password", {
        currentPassword: PASSWORD,
        newPassword: "another-long-password",
        revokeOtherSessions: true,
      })
      .expect(200);

    expect(await there.ended()).toEqual({ reason: "SIGNED_OUT" });
    expect(await here.ended()).toEqual({ reason: "SERVER_STOPPING" });
  });

  it("when the login chooses another organization", async () => {
    const mia = await test.people.member("member");
    const other = await test.people.member("owner");
    const client = await connected(mia);

    await test.people.join(mia, other.organizationId, "member");

    expect(await client.ended()).toEqual({ reason: "ORGANIZATION_CHANGED" });
  });

  it("when the platform blocks the account", async () => {
    const mia = await test.people.member("member");
    const client = await connected(mia);

    await admin
      .post(`/v1/operations/users/${mia.id}/ban`, { reason: "Spam" })
      .expect(200);

    expect(await client.ended()).toEqual({ reason: "ACCOUNT_BLOCKED" });
  });

  it("when the organization is suspended, and only there", async () => {
    const mia = await test.people.member("member");
    const other = await connected(await test.people.member("member"));
    const client = await connected(mia);

    await admin
      .post(`/v1/operations/organizations/${mia.organizationId}/suspend`, {
        reason: "Not paid",
      })
      .expect(200);

    expect(await client.ended()).toEqual({ reason: "ORGANIZATION_SUSPENDED" });
    await staysIn(other);
  });

  it("when somebody is removed from the organization", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("member", mia);
    const [hers, his] = [await connected(mia), await connected(tom)];

    await pool.query("delete from members where user_id = $1", [tom.id]);
    await announce(new MemberLeft(tom.organizationId, tom.id));

    expect(await his.ended()).toEqual({ reason: "MEMBERSHIP_ENDED" });
    await staysIn(hers);
  });

  it.each(["SIGNED_OUT_BY_ADMIN", "SIGNED_IN_ELSEWHERE"])(
    "with the reason of the event %s",
    async (reason) => {
      const mia = await test.people.member("member");
      const client = await connected(mia);

      await pool.query("delete from sessions where user_id = $1", [mia.id]);
      await announce(new SessionsEnded([mia.id], reason));

      expect(await client.ended()).toEqual({ reason });
    },
  );

  it("but not when an event is wrong or comes late", async () => {
    const mia = await test.people.member("member");
    const client = await connected(mia);

    await announce(new SessionsEnded([mia.id], "SIGNED_OUT_BY_ADMIN"));
    await announce(new MemberLeft(mia.organizationId, mia.id));

    await staysIn(client);
  });
});

describe("the check of every minute", () => {
  const check = async () => test.app.get(LiveConnections).checkAll();

  it("finds what no event told", async () => {
    const mia = await test.people.member("member");
    const tom = await test.people.member("member");
    const [hers, his] = [await connected(mia), await connected(tom)];
    await pool.query(
      "update sessions set expires_at = now() - interval '1 second' where user_id = $1",
      [mia.id],
    );

    await check();

    expect(await hers.ended()).toEqual({ reason: "SIGNED_OUT" });
    await staysIn(his);
  });

  it("finds that the logins of a customer are switched off", async () => {
    const mia = await test.people.member("member");
    const client = await connected(mia);
    await pool.query(
      `update customers set login_enabled = false where id =
         (select customer_id from organizations where id = $1)`,
      [mia.organizationId],
    );

    await check();

    expect(await client.ended()).toEqual({ reason: "SIGNED_OUT_BY_ADMIN" });
  });

  it("is one query, however many are connected", async () => {
    const owner = await test.people.member("owner");
    const clients = [await connected(owner)];
    const one = await statementsOf(check);
    for (let count = 0; count < 4; count++)
      clients.push(
        // oxlint-disable-next-line no-await-in-loop -- one after the other
        await connected(await test.people.member("member", owner)),
      );

    const many = await statementsOf(check);

    expect(one).toHaveLength(1);
    expect(many).toEqual(one);
    for (const client of clients) client.leave();
  });
});
