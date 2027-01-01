import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import { entriesBy } from "../../../support/operations/console.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

const NOTICE = "/v1/recording-notice";
const HOUR_MS = 3_600_000;
/** After everybody here joined. */
const soon = (hours: number) =>
  new Date(Date.now() + hours * HOUR_MS).toISOString();

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());

let owner: Member;
let member: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
});

/** As if an owner had switched it at this time. */
const switched = async (recordingEnabled: boolean, changedAt: string) =>
  asOwner(
    owner.organizationId,
    `insert into organizations.organization_settings (id, organization_id, recording_enabled, recording_changed_at)
     values (gen_random_uuid(), $1, $2, $3)
     on conflict (organization_id) do update set recording_enabled = $2, recording_changed_at = $3`,
    [owner.organizationId, recordingEnabled, changedAt],
  );
const noticeOf = async (who: Member) =>
  (await who.get(NOTICE).expect(200)).body as { status: string };
const confirm = async (who: Member, changedAt: string) =>
  (await who.post(`${NOTICE}/confirm`, { changedAt }).expect(200)).body as {
    status: string;
  };

describe("the notice about recording", () => {
  it("is for nobody while it was never switched on", async () => {
    expect(await noticeOf(member)).toEqual({
      status: "NONE",
      recordingEnabled: false,
    });
  });

  it("waits for each person until that person confirms it", async () => {
    const changedAt = soon(1);
    await switched(true, changedAt);
    expect(await noticeOf(member)).toEqual({
      status: "PENDING",
      recordingEnabled: true,
      changedAt,
    });

    expect(await confirm(member, changedAt)).toMatchObject({
      status: "CONFIRMED",
    });
    expect(await confirm(member, changedAt)).toMatchObject({
      status: "CONFIRMED",
    });

    expect(await noticeOf(owner)).toMatchObject({ status: "PENDING" });
    const entries = await entriesBy(member.id);
    expect(entries.map(({ action }) => action)).toEqual([
      "recording-notice.confirmed",
    ]);
  });

  it("comes again with the next change, which no older confirmation counts for", async () => {
    const [first, second] = [soon(1), soon(2)];
    await switched(true, first);
    await confirm(member, first);

    await switched(false, second);

    expect(await noticeOf(member)).toEqual({
      status: "PENDING",
      recordingEnabled: false,
      changedAt: second,
    });
    expect(await confirm(member, first)).toMatchObject({ status: "PENDING" });
    expect(await confirm(member, soon(3))).toMatchObject({ status: "PENDING" });
    expect(await confirm(member, second)).toMatchObject({
      status: "CONFIRMED",
    });
  });

  it("reaches who joins while calls are recorded, and not who joins afterwards", async () => {
    await switched(true, soon(-1));
    expect(await noticeOf(member)).toMatchObject({ status: "PENDING" });

    await switched(false, soon(-1));

    expect(await noticeOf(member)).toEqual({
      status: "NONE",
      recordingEnabled: false,
    });
  });

  it.each([{}, { changedAt: "yesterday" }, { changedAt: 5 }])(
    "isn't confirmed with %j",
    async (body) => {
      expect(outcomeOf(await member.post(`${NOTICE}/confirm`, body))).toBe(
        "400 VALIDATION_FAILED",
      );
    },
  );
});
