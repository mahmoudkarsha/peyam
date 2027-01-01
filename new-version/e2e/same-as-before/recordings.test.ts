import { anyTime, wayApart } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import type { Person, World } from "./support/world.ts";

const VIDEO = Buffer.alloc(4096, 7);

// Without a recorder the old version gives up starting one after about 15 seconds, four calls at a time.
test.describe.configure({ timeout: 180_000 });

/** An organization that records, with a group of the owner, an admin and a member. */
async function recording(world: World) {
  const { id, name, owner } = await world.organization("Callers");
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");
  await owner.changeSettings({ recordCalls: true });
  const group = (await owner.createGroup("Huddle", [member.id, admin.id])).id;
  return { organization: id, name, owner, member, admin, group };
}

/** A call of the group where the guest took part too, and that the recorder delivered. */
async function recorded(
  world: World,
  group: string,
  [host, guest]: [Person, Person],
): Promise<string> {
  const device = await host.connect();
  const { call, media } = await device.call(group, true);
  if (media === null) throw new Error("the call has no media server");
  await world.mediaServer.says(media, { joined: host.id });
  await (await guest.connect()).join(call);
  await world.mediaServer.says(media, { joined: guest.id });
  // There is no recorder: the version gives up starting one, and the test delivers the video itself.
  await device.hears("recording");
  await device.endForAll(call);
  await world.mediaServer.recorded(media, { content: VIDEO, seconds: 5 });
  await expect
    .poll(async () => statusOf(host, call), { timeout: 90_000 })
    .toBe("ready");
  return call;
}

async function statusOf(
  owner: Person,
  call: string,
): Promise<string | undefined> {
  const { items } = await owner.recordings();
  return items.find((r) => r.call === call)?.status;
}

test("turning recording on tells everybody, also by email", async ({
  world,
}) => {
  const { name, owner } = await world.organization("Callers");
  const member = await world.member(owner);
  const device = await member.connect();
  const since = Date.now();

  const settings = await owner.changeSettings({ recordCalls: true });

  const changedAt = settings.recordCallsChangedAt ?? "";
  expect(settings).toMatchObject({
    recordCalls: true,
    recordCallsChangedAt: anyTime,
  });
  expect(await device.hears("recording-notice")).toEqual({
    type: "recording-notice",
    recording: true,
    changedAt,
  });
  expect(
    (await world.email(member.email, { word: name, since })).subject,
  ).toContain(name);
});

test("a member sees the notice until they confirmed it", async ({ world }) => {
  const { owner, member } = await recording(world);
  const changedAt = (await owner.settings()).recordCallsChangedAt ?? "";
  expect((await member.me()).current?.recordingNotice).toEqual({
    recording: true,
    changedAt,
  });
  await expect(member.readRecordingNotice("not a time")).rejects.toMatchObject({
    why: "invalid",
  });

  expect(await member.readRecordingNotice(changedAt)).toBeNull();

  expect((await member.me()).current?.recordingNotice).toBeNull();
  expect((await owner.me()).current?.recordingNotice).not.toBeNull();
});

test("somebody who joins while calls are recorded sees the notice too", async ({
  world,
}) => {
  const { owner } = await recording(world);

  const late = await world.member(owner);

  expect((await late.me()).current?.recordingNotice).toMatchObject({
    recording: true,
  });
});

test("somebody who joins after recording was turned off has nothing to read", async ({
  world,
}) => {
  const { owner, member } = await recording(world);
  await owner.changeSettings({ recordCalls: false });

  const late = await world.member(owner);

  expect((await late.me()).current?.recordingNotice).toBeNull();
  expect((await member.me()).current?.recordingNotice).toMatchObject({
    recording: false,
  });
});

test("only the owner decides about recording", async ({ world }) => {
  const { member, admin } = await recording(world);

  for (const person of [member, admin]) {
    await expect(
      person.changeSettings({ recordCalls: false }),
    ).rejects.toMatchObject({ why: "not-allowed" });
    await expect(
      person.changeSettings({ recordingDays: 7 }),
    ).rejects.toMatchObject({ why: "not-allowed" });
  }
});

test("in an organization that records, every call goes through the media server", async ({
  world,
}) => {
  const { owner, member } = await recording(world);
  const conversation = (await owner.writeTo(member.id)).id;
  const caller = await owner.connect();
  const callee = await member.connect();
  const direct = caller.ring(conversation, { video: false, offer: "o" });
  await expect(direct).rejects.toMatchObject({ why: "must-go-through-server" });

  const started = await caller.call(conversation, false);

  expect(started).toMatchObject({ way: "server", recorded: true });
  expect(await callee.hears("ringing")).toMatchObject({
    way: "server",
    recorded: true,
  });
});

test("a call of two that is recorded ends when either one leaves", async ({
  world,
}) => {
  const { owner, member } = await recording(world);
  const conversation = (await owner.writeTo(member.id)).id;
  const callee = await member.connect();
  const { call, media } = await (
    await owner.connect()
  ).call(conversation, false);
  if (media === null) throw new Error("the call has no media server");
  await world.mediaServer.says(media, { joined: owner.id });

  await world.mediaServer.says(media, { left: owner.id });

  expect(await callee.hears("call-ended")).toMatchObject({
    call,
    reason: "ended",
  });
});

test("when recording fails, the call goes on and the owners hear of it", async ({
  world,
}) => {
  const { owner, member, group } = await recording(world);
  const host = await owner.connect();
  const guest = await member.connect();
  const since = Date.now();
  const { call, media } = await host.call(group, false);
  if (media === null) throw new Error("the call has no media server");

  await world.mediaServer.says(media, { joined: owner.id });

  expect(await guest.hears("recording")).toEqual({
    type: "recording",
    call,
    active: false,
  });
  expect(await host.hears("recording-failed")).toEqual({
    type: "recording-failed",
    call,
    conversation: group,
  });
  await guest.hearsNothing("recording-failed");
  await world.email(owner.email, { since });
  expect((await member.runningCalls()).map((c) => c.call)).toEqual([call]);
});

test("the owner finds a finished recording in the list", async ({ world }) => {
  const { owner, member, group } = await recording(world);

  const call = await recorded(world, group, [owner, member]);

  const about = {
    call,
    conversation: group,
    conversationKind: "group",
    conversationName: "Huddle",
  };
  const people = [owner.id, member.id].toSorted();
  const times = { startedAt: anyTime, endedAt: anyTime, seconds: 5 };
  const file = { status: "ready", size: VIDEO.length, type: "video/mp4" };
  const who = { video: true, startedBy: owner.id, people };
  const { items, more } = await owner.recordings();
  expect({ count: items.length, more }).toEqual({ count: 1, more: null });
  const { way, rest } = wayApart(items[0]);
  expect(rest).toEqual({ ...about, ...times, ...file, ...who });
  const log = async () =>
    (await member.messages(group)).find((m) => m.call?.call === call);
  await expect
    .poll(log, { timeout: 15_000 })
    .toMatchObject({ file: null, call: { recorded: true } });
  expect(way).toBe("server");
});

test("the owner plays and downloads a recording, and both are written down", async ({
  world,
}) => {
  const { owner, member, group } = await recording(world);
  const call = await recorded(world, group, [owner, member]);

  const part = await owner.play(call, { range: [0, 99] });
  const whole = await owner.play(call, { save: true });

  expect(part).toEqual({
    status: "part",
    type: "video/mp4",
    bytes: VIDEO.subarray(0, 100),
    as: "shown",
  });
  expect(whole).toEqual({
    status: "whole",
    type: "video/mp4",
    bytes: VIDEO,
    as: "saved",
  });
  const entry = { call, by: owner.id, byName: owner.name, at: anyTime };
  const log = await owner.recordingLog(call);
  // As what they did it is compared by itself.
  expect(log.map((l) => ({ ...l, as: "" }))).toEqual([
    { ...entry, as: "", did: "download" },
    { ...entry, as: "", did: "play" },
  ]);
  expect(log.map((l) => l.as)).toEqual(["owner", "owner"]);
});

test("nobody but an owner of the organization reaches a recording", async ({
  world,
}) => {
  const { owner, member, admin, group } = await recording(world);
  const other = await world.organization("Other");
  const call = await recorded(world, group, [owner, member]);

  for (const person of [member, admin]) {
    await expect(person.recordings()).rejects.toMatchObject({
      why: "owner-only",
    });
    await expect(person.play(call)).rejects.toMatchObject({
      why: "owner-only",
    });
    await expect(person.deleteRecording(call)).rejects.toMatchObject({
      why: "owner-only",
    });
    await expect(person.recordingLog()).rejects.toMatchObject({
      why: "owner-only",
    });
  }
  expect(await other.owner.recordings()).toEqual({ items: [], more: null });
  expect(await other.owner.recordingLog(call)).toEqual([]);
  await expect(other.owner.play(call)).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(other.owner.deleteRecording(call)).rejects.toMatchObject({
    why: "not-found",
  });
});

test("a deleted recording is gone, and that is written down", async ({
  world,
}) => {
  const { owner, member, group } = await recording(world);
  const call = await recorded(world, group, [owner, member]);

  await owner.deleteRecording(call);

  expect(await owner.recordings()).toEqual({ items: [], more: null });
  await expect(owner.play(call)).rejects.toMatchObject({ why: "not-found" });
  await expect(owner.deleteRecording(call)).rejects.toMatchObject({
    why: "not-found",
  });
  expect((await owner.recordingLog()).map((l) => l.did)).toEqual(["delete"]);
});

test("recordings are kept for ever, unless the owner sets a time", async ({
  world,
}) => {
  const { owner, member, group } = await recording(world);
  const call = await recorded(world, group, [owner, member]);

  await world.daysPassFor(call, 400);
  await owner.changeSettings({ recordingDays: 500 });
  await world.daysPassFor(call, 0);
  expect(await statusOf(owner, call)).toBe("ready");

  await owner.changeSettings({ recordingDays: 30 });
  await world.daysPassFor(call, 0);
  await expect
    .poll(async () => statusOf(owner, call), { timeout: 15_000 })
    .toBeUndefined();
});

test("the list is filtered by conversation and person, and read in pages", async ({
  world,
}) => {
  const { owner, member, admin, group } = await recording(world);
  const absent = await world.member(owner);
  const first = await recorded(world, group, [owner, member]);
  const second = await recorded(world, group, [owner, admin]);
  const calls = async (filter: Parameters<Person["recordings"]>[0]) =>
    (await owner.recordings(filter)).items.map((r) => r.call);

  expect(await calls({ conversation: group })).toEqual([second, first]);
  expect(await calls({ person: absent.id })).toEqual([]);
  expect(await calls({ person: member.id })).toEqual([first]);
  expect(await calls({ person: admin.id })).toEqual([second]);
  expect(await calls({ person: owner.id })).toEqual([second, first]);
  const page = await owner.recordings({ limit: 1 });
  expect(page.items.map((r) => r.call)).toEqual([second]);
  expect(await calls({ before: page.more ?? "" })).toEqual([first]);
  expect(page.more).toEqual(anyTime);
});

test("a call that only its host was in keeps its recording", async ({
  world,
}) => {
  const { owner, group } = await recording(world);
  const host = await owner.connect();
  const { call, media } = await host.call(group, true);
  if (media === null) throw new Error("the call has no media server");
  await world.mediaServer.says(media, { joined: owner.id });
  await host.hears("recording");
  await world.mediaServer.recorded(media, { content: VIDEO, seconds: 5 });
  const status = async () => statusOf(owner, call);
  await expect.poll(status, { timeout: 90_000 }).toBe("ready");

  await host.endForAll(call);

  // As long as it can take until it is gone. Where it stays, this waits to the end.
  await expect
    .poll(status, { timeout: 20_000 })
    .toBeUndefined()
    .catch(() => undefined);
  expect(await status(), "the recording after the call").toBe("ready");
});
