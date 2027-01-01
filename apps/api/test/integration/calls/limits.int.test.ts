import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { afterAll, beforeAll, expect, it } from "vitest";
import { CALL_LIMITS } from "@/contexts/calls/features/calls/application/call-limits.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { MediaCalls } from "../../support/calls/media-calls.js";
import type { Member } from "../../support/people.js";

const world = new CallWorld();
let test: TestApp;
let calls: MediaCalls;
beforeAll(async () => {
  test = await world.start();
  calls = new MediaCalls(world, test);
});
afterAll(async () => test.app.close());

/** What `contracts/asyncapi.yaml` says about a message: "At most 20 in a minute." */
const limitsOfContract = () => {
  const { operations } = parse(
    readFileSync(
      new URL("../../../../../contracts/asyncapi.yaml", import.meta.url),
      "utf8",
    ),
  ) as { operations: Record<string, { description?: string }> };
  return Object.entries(operations).flatMap(([name, { description = "" }]) => {
    const found = /^At most (\d+) in (?:a minute|(\d+) seconds)/.exec(
      description,
    );
    const type = name.replaceAll(/[A-Z]/g, "_$&").toUpperCase();
    return found === null
      ? []
      : [[type, [Number(found[1]), Number(found[2] ?? 60)]] as const];
  });
};

it("has the limits of the contract for every message about calls", () => {
  const ofContract = limitsOfContract().filter(([type]) =>
    /^(?:CALL|ICE|SCREEN)_/.test(type),
  );
  const ours = Object.values(CALL_LIMITS).map(
    ({ name, count, seconds }) => [name, [count, seconds]] as const,
  );
  expect(ofContract).toHaveLength(7);
  expect(Object.fromEntries(ours)).toEqual(Object.fromEntries(ofContract));
});

it("tells who is in a call once a second at most, and the last state for sure", async () => {
  const { members, conversationId } = await calls.group(6);
  const [ana, ...others] = members as [Member, ...Member[]];
  const place = await calls.start(ana, conversationId);
  await Promise.all(others.map(async (one) => calls.join(one, place)));
  const told = () =>
    world.clients
      .heardBy(ana.id)
      .filter(({ type }) => type === "CALL_PARTICIPANTS_CHANGED");
  const inLast = () =>
    (
      world.clients.last(ana.id, "CALL_PARTICIPANTS_CHANGED")?.[
        "participants"
      ] as unknown[] | undefined
    )?.length;

  await expect.poll(inLast, { timeout: 5000 }).toBe(6);
  expect(told().length).toBeLessThan(5);
});

it("gives a login for the relay only where there is one, and only to begin with", async () => {
  const ana = await test.people.member("member");
  const answer = await ana.get("/v1/relay-credentials").expect(200);
  const { iceServers, expiresAt } = answer.body as {
    iceServers: unknown[];
    expiresAt: string;
  };
  expect(iceServers).toEqual([]);
  const left = Date.parse(expiresAt) - Date.now();
  expect(left).toBeGreaterThan(60_000);
  expect(left).toBeLessThanOrEqual(120_000);
  expect(answer.headers["cache-control"]).toContain("no-store");
});
