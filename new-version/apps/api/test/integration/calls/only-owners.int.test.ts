import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { RecordedCalls } from "../../support/calls/recorded-calls.js";
import type { Member, Person } from "../../support/people.js";
import {
  call,
  type Operation,
  operationsOfContract,
} from "../contract/contract.js";

/**
 * Recordings belong to the owners of their organization, and to nobody else: not to its admins and members, not to owners of another one,
 * and above all not to the people of the platform (ADR 0006). Asked from outside, with every operation there is.
 */
const world = new CallWorld();
let test: TestApp;
let things: {
  readonly owner: Member;
  readonly ids: Readonly<Record<string, string>>;
  /** What nobody else may ever be shown. */
  readonly secrets: readonly string[];
};

const operations = operationsOfContract();
const ofRecordings = operations
  .filter(({ address }) => address.startsWith("/v1/recording"))
  .filter(({ need }) => need?.startsWith("recording:") === true);
const ofPlatform = operations.filter(({ address }) =>
  address.startsWith("/v1/operations/"),
);

beforeAll(async () => {
  test = await world.start();
  const recorded = new RecordedCalls(world, test);
  const { owner, id, place } = await recorded.recorded();
  const { key, reference } = await recorded.rowOf(place);
  await owner.post(`/v1/recordings/${id}/links`, { use: "PLAY" }).expect(200);
  things = {
    owner,
    ids: { recordingId: id, organizationId: owner.organizationId },
    secrets: [id, key, reference, place.callId],
  };
});
afterAll(async () => test.app.close());

/** What they get of each, with the status. */
async function answersTo(who: Person, chosen: readonly Operation[]) {
  const answers: { id: string; status: number; text: string }[] = [];
  for (const operation of chosen) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other, or the app is too busy to answer
    const answer = await call(who, operation, things.ids);
    // A refusal repeats the address that was asked for, with the ID that they sent themselves.
    const { instance, ...said } = answer.body as { instance?: string };
    expect(typeof instance === "string").toBe(answer.status >= 400);
    const { status } = answer;
    answers.push({ id: operation.id, status, text: JSON.stringify(said) });
  }
  return answers;
}
const shown = (answers: readonly { text: string }[]) =>
  things.secrets.filter((secret) =>
    answers.some(({ text }) => text.includes(secret)),
  );

it("knows every operation about recordings", () => {
  expect(ofRecordings.map(({ id }) => id).sort()).toEqual([
    "createRecordingLink",
    "deleteRecording",
    "getRecording",
    "listRecordingAccesses",
    "listRecordings",
  ]);
  expect(ofPlatform.length).toBeGreaterThan(10);
  expect(
    ofPlatform.filter(({ id, address }) =>
      /recording/i.test(`${id} ${address}`),
    ),
  ).toEqual([]);
});

describe("a super admin", { timeout: 60_000 }, () => {
  it("is refused at every operation about recordings", async () => {
    const answers = await answersTo(
      await test.people.superAdmin(),
      ofRecordings,
    );
    expect(answers.map(({ status }) => status)).toEqual(
      ofRecordings.map(() => 403),
    );
    expect(shown(answers)).toEqual([]);
  });

  it("is refused also as an admin of that organization", async () => {
    const admin = await test.people.join(
      await test.people.superAdmin(),
      things.owner.organizationId,
      "admin",
    );
    const answers = await answersTo(admin, ofRecordings);
    expect(answers.map(({ status }) => status)).toEqual(
      ofRecordings.map(() => 403),
    );
  });

  it("sees nothing of one in anything that the platform can do", async () => {
    // First what only reads: the others may remove the organization.
    const reading = ofPlatform.filter(({ method }) => method === "get");
    const writing = ofPlatform.filter(({ method }) => method !== "get");
    const admin = await test.people.superAdmin();
    const answers = [
      ...(await answersTo(admin, reading)),
      ...(await answersTo(admin, writing)),
    ];
    expect(answers.some(({ status }) => status === 200)).toBe(true);
    expect(shown(answers)).toEqual([]);
  });
});

describe("in an organization", () => {
  it.each(["admin", "member"] as const)(
    "the role %s is refused",
    async (role) => {
      const colleague = await test.people.member(role, things.owner);
      const answers = await answersTo(colleague, ofRecordings);
      expect(answers.map(({ status }) => status)).toEqual(
        ofRecordings.map(() => 403),
      );
      expect(shown(answers)).toEqual([]);
    },
  );

  it("the audit log says nothing about them, because admins read it", async () => {
    const { body } = (await things.owner
      .get("/v1/audit-log-entries")
      .expect(200)) as { body: unknown };
    expect(shown([{ text: JSON.stringify(body) }])).toEqual([]);
  });
});

it("is not there for an owner of another organization", async () => {
  const stranger = await test.people.member("owner");
  const answers = await answersTo(stranger, ofRecordings);
  const byId = Object.fromEntries(
    answers.map(({ id, status }) => [id, status]),
  );
  expect(byId).toEqual({
    listRecordings: 200,
    listRecordingAccesses: 200,
    getRecording: 404,
    deleteRecording: 404,
    createRecordingLink: 404,
  });
  expect(shown(answers)).toEqual([]);
});

it("is still there for its owner after all that", async () => {
  const answer = await things.owner.get(
    `/v1/recordings/${things.ids["recordingId"] ?? ""}`,
  );
  // One of the operations of the platform may have suspended or deleted the organization, which locks everybody out.
  expect([200, 403]).toContain(answer.status);
  expect(world.storage.files.size).toBe(1);
});
