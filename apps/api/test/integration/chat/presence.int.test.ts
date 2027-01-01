import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DataOwners } from "@/contexts/organizations/index.js";
import { connect } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import type { Member, Person } from "../../support/people.js";

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp();
});
afterAll(async () => test.app.close());

const connected = async (who: Member) => connect(test.address, who);
const seenBy = async (who: Member, ...people: Person[]) => {
  const query = people.map(({ id }) => `userId=${id}`).join("&");
  const body = (await who.get(`/v1/presences?${query}`).expect(200))
    .body as object;
  return (body as { items: unknown[] }).items;
};
const TIME = expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/) as string;

describe("the list of who is online", () => {
  it("says it of every member, and when the others were seen last", async () => {
    const mia = await test.people.member("member");
    const [tom, zoe] = [
      await test.people.member("member", mia),
      await test.people.member("member", mia),
    ];
    const his = await connected(tom);

    expect(await seenBy(mia, tom, zoe)).toEqual([
      { userId: tom.id, online: true },
      { userId: zoe.id, online: false },
    ]);

    his.leave();
    await expect
      .poll(async () => seenBy(mia, tom))
      .toEqual([{ userId: tom.id, online: false, lastSeenAt: TIME }]);
  });

  it("leaves out who isn't a member, also when they are online", async () => {
    const mia = await test.people.member("member");
    const stranger = await test.people.member("member");
    const theirs = await connected(stranger);

    expect(await seenBy(mia, stranger)).toEqual([]);

    theirs.leave();
  });

  it.each([
    "",
    "?userId=mia",
    `?userId=${randomUUID()}&userId=x`,
    `?${Array.from({ length: 101 }, () => `userId=${randomUUID()}`).join("&")}`,
  ])("refuses %.40s", async (query) => {
    const mia = await test.people.member("member");

    await mia.get(`/v1/presences${query}`).expect(400);
  });
});

describe("PRESENCE_CHANGED", () => {
  it("comes only for the first and the last connection of a person", async () => {
    const mia = await test.people.member("member");
    const tom = await test.people.member("member", mia);
    const hers = await connected(mia);
    const ofTom = () =>
      hers
        .of("PRESENCE_CHANGED")
        .map((body) => (body as { presence: { userId: string } }).presence)
        .filter(({ userId }) => userId === tom.id);

    const phone = await connected(tom);
    const laptop = await connected(tom);
    phone.leave();
    await laptop.send("NOBODY_SEND", {});
    laptop.leave();

    await expect.poll(ofTom, { timeout: 5000 }).toEqual([
      { userId: tom.id, online: true },
      { userId: tom.id, online: false, lastSeenAt: TIME },
    ]);
    hers.leave();
  });

  it("is never heard in another organization", async () => {
    const mia = await test.people.member("member");
    const other = await test.people.member("member");
    const hers = await connected(mia);
    const his = await connected(other);

    his.leave();
    await expect
      .poll(async () => seenBy(other, other))
      .toMatchObject([{ online: false }]);

    expect(JSON.stringify(hers.got)).not.toContain(other.id);
    hers.leave();
  });
});

describe("when somebody was seen", () => {
  it("is removed with the organization", async () => {
    const mia = await test.people.member("member");
    (await connected(mia)).leave();
    await expect
      .poll(async () => seenBy(mia, mia))
      .toMatchObject([{ lastSeenAt: TIME }]);
    const owner = test.app
      .get(DataOwners)
      .all()
      .find(({ name }) => name === "chat.presence");

    const first = await owner?.purge(mia.organizationId, 0);
    const second = await owner?.purge(mia.organizationId, 0);

    expect([first?.removed, second?.removed]).toEqual([1, 0]);
    expect(await seenBy(mia, mia)).toEqual([{ userId: mia.id, online: false }]);
  });
});
