import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { StorageUsage } from "@/contexts/chat/index.js";
import { RecordingKeeper } from "@/contexts/calls/features/recordings/index.js";
import { RecordingUsage } from "@/contexts/calls/index.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { RecordedCalls } from "../../support/calls/recorded-calls.js";
import { asOwner } from "../../support/databases.js";

const world = new CallWorld();
let test: TestApp;
let recorded: RecordedCalls;

beforeAll(async () => {
  test = await world.start();
  recorded = new RecordedCalls(world, test);
});
afterAll(async () => test.app.close());

interface Items {
  readonly items: readonly { readonly id: string; readonly action?: string }[];
  readonly nextCursor?: string;
}

describe("the list of recordings", () => {
  it("is in pages, the newest first, and can be narrowed", async () => {
    const {
      owner,
      colleague,
      conversationId,
      id: first,
    } = await recorded.recorded();
    const place = await recorded.calls.start(colleague, conversationId);
    const { id: second } = await recorded.rowOf(place);
    const list = async (query: string) =>
      (await owner.get(`/v1/recordings?${query}`).expect(200)).body as Items;
    const page = await list("limit=1");
    expect(page.items.map(({ id }) => id)).toEqual([second]);
    const next = await list(`limit=1&cursor=${page.nextCursor ?? ""}`);
    expect(next.items.map(({ id }) => id)).toEqual([first]);
    expect(next.nextCursor).toBeUndefined();
    const ids = async (query: string) =>
      (await list(query)).items.map(({ id }) => id);
    expect(await ids("status=READY")).toEqual([first]);
    expect(await ids(`userId=${owner.id}`)).toEqual([first]);
    expect(await ids(`conversationId=${conversationId}`)).toHaveLength(2);
    expect(await ids("startedBefore=2020-01-01T00:00:00Z")).toEqual([]);
    expect(await ids("startedFrom=2020-01-01T00:00:00Z")).toHaveLength(2);
    await owner.get("/v1/recordings?startedFrom=yesterday").expect(400);
  });
});

describe("a link", () => {
  it("is for five minutes to play and one to download, and written down: playing once in ten minutes, downloading always", async () => {
    const { owner, id } = await recorded.recorded();
    const link = async (use: string) =>
      owner.post(`/v1/recordings/${id}/links`, { use }).expect(200);
    const answer = await link("PLAY");
    expect(answer.get("Cache-Control")).toBe("no-store");
    const { url, expiresAt } = answer.body as {
      url: string;
      expiresAt: string;
    };
    expect(url).toMatch(/as=inline&name=recording-[\d-]+\.mp4$/);
    expect(new Date(expiresAt).getTime() - Date.now()).toBeLessThanOrEqual(
      300_000,
    );
    const [download] = await Promise.all([
      link("DOWNLOAD"),
      link("DOWNLOAD"),
      link("PLAY"),
      link("PLAY"),
    ]);
    const saved = download.body as { url: string; expiresAt: string };
    expect(saved.url).toContain("as=attachment");
    expect(
      new Date(saved.expiresAt).getTime() - Date.now(),
    ).toBeLessThanOrEqual(60_000);
    const { body } = (await owner
      .get(`/v1/recording-accesses?recordingId=${id}`)
      .expect(200)) as { body: unknown };
    const actions = (body as Items).items
      .map(({ action }) => String(action))
      .sort();
    expect(actions).toEqual(["DOWNLOAD", "DOWNLOAD", "PLAY"]);
    expect((body as Items).items[0]).toMatchObject({
      recordingId: id,
      person: { userId: owner.id },
    });
  });

  it("isn't there while the call goes on, or after the recorder failed", async () => {
    const { owner, colleague, conversationId } = await recorded.office();
    const place = await recorded.calls.start(colleague, conversationId);
    const { id } = await recorded.rowOf(place);
    const path = `/v1/recordings/${id}`;
    const early = await owner
      .post(`${path}/links`, { use: "PLAY" })
      .expect(409);
    expect(early.body).toMatchObject({ code: "RECORDING_NOT_READY" });
    await owner.delete(path).expect(409);
    await recorded.report(place, "EGRESS_FAILED");
    await owner.post(`${path}/links`, { use: "PLAY" }).expect(409);
    await owner.delete(path).expect(204);
  });
});

describe("deleting", () => {
  it("takes the file away for good, and leaves who did it and the message", async () => {
    const { owner, place, id } = await recorded.recorded();
    const { key } = await recorded.rowOf(place);
    await owner.delete(`/v1/recordings/${id}`).expect(204);
    await owner.get(`/v1/recordings/${id}`).expect(404);
    await owner.delete(`/v1/recordings/${id}`).expect(404);
    await owner.post(`/v1/recordings/${id}/links`, { use: "PLAY" }).expect(404);
    await expect.poll(() => world.storage.files.has(key)).toBe(false);
    const { body } = (await owner
      .get(`/v1/recording-accesses?recordingId=${id}`)
      .expect(200)) as { body: unknown };
    expect((body as Items).items).toMatchObject([{ action: "DELETE" }]);
    expect(world.messages.written.has(place.callId)).toBe(true);
  });

  it("gives its room back, which it took like a file", async () => {
    const { owner, id } = await recorded.recorded();
    const used = async () =>
      test.app.get(StorageUsage).usedBytes(owner.organizationId);
    expect(await used()).toBe(4096);
    await owner.delete(`/v1/recordings/${id}`).expect(204);
    expect(await used()).toBe(0);
    await owner.delete(`/v1/recordings/${id}`).expect(404);
    expect(await used()).toBe(0);
  });

  it("happens by itself when a recording is older than the organization wants", async () => {
    const { owner, id, place } = await recorded.recorded();
    const young = await recorded.recorded();
    const age = async (days: number) =>
      asOwner(
        owner.organizationId,
        "update calls.recordings set ended_at = now() - make_interval(days => $2) where id = $1",
        [id, days],
      );
    const keeper = test.app.get(RecordingKeeper);
    await age(29);
    await keeper.deleteOld();
    const { body } = (await owner.get(`/v1/recordings/${id}`).expect(200)) as {
      body: unknown;
    };
    expect(body).toHaveProperty("expiresAt");
    await age(31);
    await keeper.deleteOld();
    await owner.get(`/v1/recordings/${id}`).expect(404);
    await expect
      .poll(async () =>
        asOwner(
          owner.organizationId,
          "select id from calls.recordings where call_id = $1",
          [place.callId],
        ),
      )
      .toEqual([]);
    await young.owner.get(`/v1/recordings/${young.id}`).expect(200);
  });

  it("takes every file of a removed organization, and waits for one that is being written", async () => {
    const { owner, colleague, conversationId, place } =
      await recorded.recorded();
    const { key } = await recorded.rowOf(place);
    const running = await recorded.calls.start(colleague, conversationId);
    const keeper = test.app.get(RecordingKeeper);
    expect(await keeper.purge(owner.organizationId)).toEqual({
      removed: 1,
      waiting: true,
    });
    expect(world.storage.files.has(key)).toBe(false);
    await recorded.report(running, "EGRESS_FAILED");
    expect(await keeper.purge(owner.organizationId)).toEqual({
      removed: 1,
      waiting: false,
    });
  });
});

it("gives others only two numbers for an organization", async () => {
  const { owner, id } = await recorded.recorded();
  const usage = test.app.get(RecordingUsage);
  expect(await usage.of(owner.organizationId)).toEqual({
    count: 1,
    sizeBytes: 4096,
  });
  await owner.delete(`/v1/recordings/${id}`).expect(204);
  expect(await usage.of(owner.organizationId)).toEqual({
    count: 0,
    sizeBytes: 0,
  });
});
