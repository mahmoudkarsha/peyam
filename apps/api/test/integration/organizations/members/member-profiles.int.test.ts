import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MemberProfiles } from "@/contexts/organizations/features/member-profiles/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { entriesBy } from "../../../support/operations/console.js";
import {
  outcomeOf,
  profileOf,
  withHandle,
} from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

const MINE = "/v1/me/member-profile";

let test: TestApp;
let mia: Member;
let tom: Member;
let stranger: Member;
beforeAll(async () => {
  test = await startApp({ receives: false });
  mia = await test.people.member("member");
  tom = await test.people.member("member", mia);
  stranger = await test.people.member("owner");
  await withHandle(mia.organizationId, tom.id, "Tom.42");
});
afterAll(async () => test.app.close());

const found = async (who: Member, query: string) => {
  const answer = await who.get(`/v1/member-profiles?${query}`).expect(200);
  return (answer.body as { items: { userId: string }[] }).items;
};

describe("looking a colleague up", () => {
  it("works with the whole handle, whatever the case, and shows no address", async () => {
    expect(await found(mia, "handle=TOM.42")).toEqual([
      {
        userId: tom.id,
        name: "Mia Test",
        handle: "Tom.42",
        role: "MEMBER",
        online: false,
      },
    ]);
    expect(await found(mia, "handle=Tom")).toEqual([]);
    expect(await found(mia, "handle=%20tom.42%20")).toHaveLength(1);
  });

  it("works with IDs, and leaves out who isn't here", async () => {
    const query = [tom.id, mia.id, stranger.id, randomUUID()]
      .map((id) => `userId=${id}`)
      .join("&");

    const people = (await found(mia, query)).map(({ userId }) => userId);

    expect(people).toEqual([mia.id, tom.id].toSorted());
    expect(await found(mia, `userId=${tom.id}`)).toHaveLength(1);
  });

  it("finds nobody of another organization", async () => {
    expect(await found(stranger, "handle=tom.42")).toEqual([]);
    expect(await found(stranger, `userId=${tom.id}`)).toEqual([]);
  });

  it.each(["", "?userId=abc", "?handle=a"])(
    "needs a handle or IDs: %j",
    async (query) => {
      const answer = await mia.get(`/v1/member-profiles${query}`);

      expect(outcomeOf(answer)).toBe("400 VALIDATION_FAILED");
    },
  );
});

describe("the own profile", () => {
  it("has a text that the person writes and takes away", async () => {
    await mia.patch(MINE, { bio: "Silav!" }).expect(200);
    const [entry] = await entriesBy(mia.id);
    expect(entry).toMatchObject({
      action: "member-profile.changed",
      organization_id: mia.organizationId,
      after: { fields: ["bio"] },
    });
    expect((await mia.get(MINE)).body).toMatchObject({
      userId: mia.id,
      bio: "Silav!",
      handle: mia.email.slice(0, 24),
    });
    expect((await found(tom, `userId=${mia.id}`))[0]).toMatchObject({
      bio: "Silav!",
    });

    const answer = await mia.patch(MINE, { bio: null }).expect(200);

    expect(answer.body).not.toHaveProperty("bio");
  });

  it.each(["", "  "])(
    "has no text when the person empties it: %j",
    async (bio) => {
      await mia.patch(MINE, { bio: "Silav!" }).expect(200);

      const answer = await mia.patch(MINE, { bio }).expect(200);

      expect(answer.body).not.toHaveProperty("bio");
      expect((await found(tom, `userId=${mia.id}`))[0]).not.toHaveProperty(
        "bio",
      );
    },
  );

  it("takes no picture that isn't a file of the person, and `null` is right when there is none", async () => {
    const answer = await mia.patch(MINE, { pictureFileId: randomUUID() });

    expect(outcomeOf(answer)).toBe("422 FILE_NOT_USABLE");
    await mia.patch(MINE, { pictureFileId: null }).expect(200);
  });

  it.each([{}, { bio: "x".repeat(281) }, { handle: "boss" }])(
    "isn't changed by %j",
    async (body) => {
      expect(outcomeOf(await mia.patch(MINE, body))).toBe(
        "400 VALIDATION_FAILED",
      );
    },
  );
});

describe("the first handle", () => {
  it("comes from the address, with a number when a colleague has it", async () => {
    const profiles = test.app.get(MemberProfiles);
    const owner = await test.people.member("owner");
    const { organizationId } = owner;
    const start = owner.email.slice(0, 24);
    await profiles.give(organizationId, owner.id);
    const other = await test.people.member("member", owner);
    await withHandle(organizationId, randomUUID(), other.email.slice(0, 24));

    await Promise.all([
      profiles.give(organizationId, other.id),
      profiles.give(organizationId, other.id),
    ]);

    expect(await profileOf(organizationId, owner.id)).toMatchObject({
      handle: start,
    });
    expect(await profileOf(organizationId, other.id)).toMatchObject({
      handle: `${other.email.slice(0, 24)}2`,
    });
  });

  it("isn't given to somebody who isn't a member", async () => {
    await test.app.get(MemberProfiles).give(mia.organizationId, stranger.id);

    expect(await profileOf(mia.organizationId, stranger.id)).toBeUndefined();
  });
});
