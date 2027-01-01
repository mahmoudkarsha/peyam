import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import type { ServerAbilities } from "@/contexts/organizations/features/organization-settings/domain/organization-settings.js";
import {
  OrganizationPolicies,
  OrganizationSettingsChanged,
  RecordingSwitched,
} from "@/contexts/organizations/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import { entriesBy } from "../../../support/operations/console.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

const SETTINGS = "/v1/organization-settings";
const MIB = 1024 * 1024;
const NEW = {
  singleDevice: false,
  maxUploadSizeBytes: 100 * MIB,
  callsEnabled: true,
  videoEnabled: true,
  groupCallsEnabled: true,
  screenSharingEnabled: true,
  maxCallParticipants: 50,
  recordingEnabled: false,
  recordingRetentionDays: null,
  groupCallsAvailable: false,
  recordingAvailable: false,
  secondStepRequired: false,
  isReadOnly: false,
};

/** What the server can do. */
let abilities: ServerAbilities;
let test: TestApp;
beforeAll(async () => {
  test = await startApp({
    receives: false,
    fakes: [{ of: ServerSettings, value: { abilities: () => abilities } }],
  });
});
afterAll(async () => test.app.close());

/** As if the server had these settings. */
const onServer = (more: Partial<ServerAbilities> = {}) => {
  abilities = {
    groupCallsAvailable: false,
    recordingAvailable: false,
    maxUploadSizeBytes: 100 * MIB,
    ...more,
  };
};
beforeEach(() => {
  onServer();
});

let owner: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
});

const eventsOf = async (organizationId: string) =>
  asOwner<{ subject: string; payload: { values: object } }>(
    organizationId,
    "select subject, payload from outbox where organization_id = $1 order by created_at, id",
    [organizationId],
  );

describe("the settings of an organization", () => {
  it("have their values before anybody changes them, and every member reads them", async () => {
    const member = await test.people.member("member", owner);

    expect((await member.get(SETTINGS).expect(200)).body).toEqual(NEW);
  });

  it("are changed by the owner, count at once, and are in the audit log", async () => {
    const changes = { singleDevice: true, recordingRetentionDays: 30 };

    const answer = await owner.patch(SETTINGS, changes).expect(200);

    expect(answer.body).toEqual({ ...NEW, ...changes });
    expect(
      await test.app.get(OrganizationPolicies).of(owner.organizationId),
    ).toMatchObject(changes);
    expect((await entriesBy(owner.id)).at(-1)).toMatchObject({
      action: "organization-settings.changed",
      before: { singleDevice: false, recordingRetentionDays: null },
      after: changes,
    });
    await owner.patch(SETTINGS, { recordingRetentionDays: null }).expect(200);
    expect((await owner.get(SETTINGS)).body).toMatchObject({
      recordingRetentionDays: null,
    });
  });

  it("aren't changed by an admin or a member", async () => {
    for (const role of ["admin", "member"] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      const somebody = await test.people.member(role, owner);
      // oxlint-disable-next-line no-await-in-loop
      const answer = await somebody.patch(SETTINGS, { callsEnabled: false });
      expect(outcomeOf(answer)).toBe("403 FORBIDDEN");
    }
    expect((await owner.get(SETTINGS)).body).toEqual(NEW);
  });

  it("belong to one organization only", async () => {
    const other = await test.people.member("owner");

    await owner.patch(SETTINGS, { videoEnabled: false }).expect(200);

    expect((await other.get(SETTINGS)).body).toEqual(NEW);
  });

  it.each([
    {},
    { singleDevice: null },
    { maxUploadSizeBytes: MIB - 1 },
    { maxCallParticipants: 201 },
    { recordingRetentionDays: 0 },
    { groupCallsAvailable: true },
  ])("aren't changed by %j", async (body) => {
    expect(outcomeOf(await owner.patch(SETTINGS, body))).toBe(
      "400 VALIDATION_FAILED",
    );
  });
});

describe("what the server can do", () => {
  it("limits the uploads, also those that were chosen before", async () => {
    const tooMuch = await owner.patch(SETTINGS, {
      maxUploadSizeBytes: 101 * MIB,
    });
    expect(outcomeOf(tooMuch)).toBe("422 ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH");
    expect((tooMuch.body as { detail: string }).detail).not.toMatch(/\d/);

    onServer({ maxUploadSizeBytes: 50 * MIB });

    expect((await owner.get(SETTINGS)).body).toMatchObject({
      maxUploadSizeBytes: 50 * MIB,
    });
  });

  it("is said to every member", async () => {
    onServer({ groupCallsAvailable: true });

    expect((await owner.get(SETTINGS)).body).toMatchObject({
      groupCallsAvailable: true,
      recordingAvailable: false,
    });
  });
});

describe("recording", () => {
  it("can't be switched on without a recorder", async () => {
    const answer = await owner.patch(SETTINGS, { recordingEnabled: true });

    expect(outcomeOf(answer)).toBe("503 RECORDING_UNAVAILABLE");
    expect((await owner.get(SETTINGS)).body).toEqual(NEW);
  });

  it("tells the other areas when it is switched, and not when it stays", async () => {
    onServer({ recordingAvailable: true });
    const on = await owner.patch(SETTINGS, { recordingEnabled: true });
    await owner.patch(SETTINGS, { recordingEnabled: true }).expect(200);
    await owner.patch(SETTINGS, { callsEnabled: false }).expect(200);

    const { recordingChangedAt } = on.body as { recordingChangedAt: string };
    const events = await eventsOf(owner.organizationId);

    expect(events.map(({ subject }) => subject)).toEqual([
      OrganizationSettingsChanged.name,
      RecordingSwitched.name,
      OrganizationSettingsChanged.name,
    ]);
    expect(events[1]?.payload.values).toEqual({
      organizationId: owner.organizationId,
      recordingEnabled: true,
      changedAt: recordingChangedAt,
    });
  });
});
