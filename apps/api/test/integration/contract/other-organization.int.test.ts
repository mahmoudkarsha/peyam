import { randomUUID } from "node:crypto";
import { permissionsOfMember } from "@newstarters/talk-authorization";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { addRows, rowsOfCall } from "../../support/organizations/everything.js";
import type { Member } from "../../support/people.js";
import { addPhone, subscribe } from "../../support/push/push-app.js";
import { call, type Operation, operationsOfContract } from "./contract.js";

/** Whether an owner may call it. The rest is for super admins. */
const isForOwners = ({ need = "nothing", ofConsole }: Operation) =>
  need === "login" ||
  need === "organization" ||
  (!ofConsole &&
    permissionsOfMember("owner").some((permission) => permission === need));
const operations = operationsOfContract().filter(isForOwners);

/** One of each thing that a member can address, by the name of its place in an address. A new feature adds its own. */
const thingsOf = async (owner: Member): Promise<Record<string, string>> => {
  const answer = await owner.get("/v1/me/sessions").expect(200);
  const { items } = answer.body as { items: [{ id: string }] };
  const invited = await owner
    .post("/v1/organization-invitations", {
      email: `${owner.id}@example.test`,
      role: "MEMBER",
    })
    .expect(201);
  const colleague = await test.people.member("member", owner);
  const opened = await owner
    .put(`/v1/direct-conversations/${colleague.id}`, {})
    .expect(200);
  const conversationId = (opened.body as { id: string }).id;
  const sent = await owner
    .post(`/v1/conversations/${conversationId}/messages`, {
      clientMessageId: randomUUID(),
      type: "LIKE",
    })
    .expect(201);
  const upload = await owner
    .post("/v1/file-uploads", {
      name: "a.pdf",
      contentType: "application/pdf",
      sizeBytes: 1,
    })
    .expect(201);
  return {
    ...(await callOf(owner)),
    organizationId: owner.organizationId,
    conversationId,
    messageId: (sent.body as { id: string }).id,
    sessionId: items[0].id,
    userId: owner.id,
    invitationId: (invited.body as { id: string }).id,
    fileId: (upload.body as { file: { id: string } }).file.id,
    subscriptionId: (await subscribe(owner)).id,
    deviceId: (await addPhone(owner)).id,
  };
};

/** A call that the owner is in, with its recording. */
const callOf = async ({ id, organizationId }: Member) => {
  const [callId, recordingId] = [randomUUID(), randomUUID()];
  await addRows(
    organizationId,
    rowsOfCall({ callId, recordingId, userId: id }),
  );
  return { callId, recordingId };
};

/** Operations that say the same whether something is there or not, so they tell nobody anything. They need a test of their own. */
const SAYS_NOTHING: Readonly<Record<string, number>> = {
  // `contacts.int.test.ts`: the contact of somebody else stays.
  removeContact: 204,
};

let test: TestApp;
let other: Member;
/** The things of somebody else. */
let theirs: Readonly<Record<string, string>>;
beforeAll(async () => {
  test = await startApp();
  other = await test.people.member("owner");
  theirs = await thingsOf(other);
});
afterAll(async () => test.app.close());

it("knows a thing of another organization for each place in an address", () => {
  const places = operations.flatMap((operation) => operation.places);

  expect(places).not.toEqual([]);
  expect(places.filter((place) => theirs[place] === undefined)).toEqual([]);
});

it("finds nothing of another organization, whatever its ID is", async () => {
  const chosen = operations.filter(({ places }) => places.length > 0);
  const owner = await test.people.member("owner");

  const answers: string[] = [];
  for (const operation of chosen) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other, or the app is too busy to answer
    const { status } = await call(owner, operation, theirs);
    answers.push(`${operation.id} ${String(status)}`);
  }

  expect(answers).toEqual(
    chosen.map(({ id }) => `${id} ${String(SAYS_NOTHING[id] ?? 404)}`),
  );
  // And it is all still there.
  await other.get("/v1/audit-log-entries").expect(200);
});

it("shows nothing of another organization in what it lists", async () => {
  const chosen = operations.filter(
    ({ method, places }) => method === "get" && places.length === 0,
  );
  const owner = await test.people.member("owner");

  const answers = await Promise.all(
    chosen.map(async (each) => call(owner, each)),
  );

  expect(answers.filter(({ status }) => status !== 200)).toEqual([]);
  const shown = JSON.stringify(answers.map(({ body }) => body as unknown));
  expect(Object.values(theirs).filter((id) => shown.includes(id))).toEqual([]);
});
