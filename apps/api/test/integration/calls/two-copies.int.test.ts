import { afterAll, beforeAll, expect, it } from "vitest";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { MediaCalls } from "../../support/calls/media-calls.js";
import { requestsWith, type Requests, WEB } from "../../support/requests.js";
import type { Member } from "../../support/people.js";

/** Two copies of the app with one database and one Redis, as on a server. */
const world = new CallWorld();
let first: TestApp;
let second: TestApp;

beforeAll(async () => {
  first = await world.start();
  second = await world.start({ receives: false });
});
afterAll(async () => {
  await first.app.close();
});

/** The same person, whose request another copy answers. */
const at = ({ app }: TestApp, { session }: Member): Requests =>
  requestsWith(app, { Cookie: cookieOf(session), Origin: WEB });
const cookieOf = (session: string) => `better-auth.session_token=${session}`;

it("agree on a call, and it goes on when the copy that started it stops", async () => {
  const calls = new MediaCalls(world, second);
  const members = await new MediaCalls(world, first).group(4);
  const [ana, ben, cem, dua] = members.members as [
    Member,
    Member,
    Member,
    Member,
  ];
  const answer = await at(second, ana)
    .post("/v1/calls", { conversationId: members.conversationId, video: false })
    .expect(201);
  const { callId } = answer.body as { callId: string };
  const place = { organizationId: ana.organizationId, callId };
  world.policies.set(ana.organizationId, { maxCallParticipants: 2 });

  const joins = await Promise.all([
    at(first, ben).post(`/v1/calls/${callId}/join`),
    at(second, cem).post(`/v1/calls/${callId}/join`),
    at(first, dua).post(`/v1/calls/${callId}/join`),
  ]);
  expect(joins.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
    200, 409, 409,
  ]);
  expect((await calls.row<{ status: string }>(place, "status"))?.status).toBe(
    "ONGOING",
  );

  await second.app.close();
  const seen = await at(first, ana).get(`/v1/calls/${callId}`).expect(200);
  expect(seen.body).toMatchObject({ status: "ONGOING", myState: "JOINED" });
  await at(first, ana).post(`/v1/calls/${callId}/end`).expect(204);
});
