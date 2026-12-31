import { anyId, anyTime } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import type { Device, Joined, Media, Person, World } from "./support/world.ts";

const ALL_SOURCES = [
  "microphone",
  "camera",
  "screen_share",
  "screen_share_audio",
];

/** A group of the owner, an admin of the organization and a member, all connected. */
async function huddle(world: World) {
  const { id: organization, owner } = await world.organization();
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");
  const group = (await owner.createGroup("Huddle", [member.id, admin.id])).id;
  const devices = {
    host: await owner.connect(),
    guest: await member.connect(),
    boss: await admin.connect(),
  };
  return { organization, owner, member, admin, group, ...devices };
}

function mediaOf(joined: Joined): Media {
  if (joined.media === null) throw new Error("the call has no media server");
  return joined.media;
}

/** The host starts the call, and these join it: the media server says so. */
async function running(
  world: World,
  group: string,
  host: [Device, Person],
  ...others: [Device, Person][]
) {
  const started = await host[0].call(group, true);
  const media = mediaOf(started);
  await world.mediaServer.says(media, { joined: host[1].id });
  for (const [device, person] of others) {
    await device.join(started.call);
    await world.mediaServer.says(media, { joined: person.id });
  }
  return { call: started.call, media };
}

test("starting a group call gives the way into it and rings the others", async ({
  world,
}) => {
  const { owner, group, host, guest } = await huddle(world);

  const started = await host.call(group, true);

  const media = {
    url: "ws://localhost:7980",
    token: expect.any(String),
    who: owner.id,
    mayJoin: true,
  };
  const room = expect.stringContaining(started.call);
  expect(started).toEqual({
    call: anyId,
    conversation: group,
    way: "server",
    video: true,
    recorded: false,
    media: { ...media, room, maySend: ALL_SOURCES },
  });
  const about = {
    call: started.call,
    conversation: group,
    video: true,
    recorded: false,
  };
  expect(await guest.hears("ringing")).toEqual({
    type: "ringing",
    ...about,
    from: owner.id,
    offer: "",
    way: "server",
  });
  expect(await guest.hears("call-started")).toEqual({
    type: "call-started",
    ...about,
    startedBy: owner.id,
  });
});

test("a second call in a conversation points to the running one", async ({
  world,
}) => {
  const { group, host, guest } = await huddle(world);
  const { call } = await host.call(group, false);

  await expect(guest.call(group, false)).rejects.toMatchObject({
    why: "call-running",
    call,
  });
});

test("members see the running call with who is in it, others don't", async ({
  world,
}) => {
  const { owner, member, group, host, guest } = await huddle(world);
  const outsider = await world.member(owner);
  const { call } = await running(world, group, [host, owner], [guest, member]);

  expect(await member.runningCalls()).toEqual([
    {
      call,
      conversation: group,
      startedBy: owner.id,
      video: true,
      recorded: false,
      people: [owner.id, member.id].toSorted(),
      screenSharedBy: null,
      startedAt: anyTime,
    },
  ]);
  expect(await outsider.runningCalls()).toEqual([]);
});

test("a phone joins without a live connection, and outsiders don't find the call", async ({
  world,
}) => {
  const { owner, member, group, host } = await huddle(world);
  const outsider = await world.member(owner);
  const other = await world.organization("Other");
  const { call } = await host.call(group, false);

  const joined = await member.joinCall(call);

  expect(mediaOf(joined)).toMatchObject({
    who: member.id,
    maySend: ALL_SOURCES,
  });
  await expect(other.owner.joinCall(call)).rejects.toMatchObject({
    why: "no-such-call",
  });
  await expect(outsider.joinCall(call)).rejects.toMatchObject({
    why: "no-such-call",
  });
  await expect(member.joinCall("no-such-call")).rejects.toMatchObject({
    why: "no-such-call",
  });
});

test("the media server says who is in the call, and repeats are ignored", async ({
  world,
}) => {
  const { owner, member, group, host, guest, boss } = await huddle(world);
  const { media, call } = await running(world, group, [host, owner]);
  await guest.join(call);

  expect(
    await world.mediaServer.says(media, { joined: member.id }, { twice: true }),
  ).toBe("already-known");

  const both = {
    type: "call-people",
    call,
    conversation: group,
    people: [owner.id, member.id].toSorted(),
  };
  expect(await boss.hears("call-people", (h) => h.people.length === 2)).toEqual(
    both,
  );
  await world.mediaServer.says(media, { joined: "EG_recorder" });
  expect((await member.runningCalls())[0]?.people).toHaveLength(2);
  boss.forget();
  await world.mediaServer.says(media, { left: member.id });
  expect(
    (await boss.hears("call-people", (h) => h.people.length === 1)).people,
  ).toEqual([owner.id]);
});

test("events that aren't signed, or name another organization, are refused", async ({
  world,
}) => {
  const { owner, group, host } = await huddle(world);
  const other = await world.organization("Other");
  const { media } = await running(world, group, [host, owner]);

  const forged = world.mediaServer.says(
    media,
    { closed: true },
    { badSignature: true },
  );
  await expect(forged).rejects.toMatchObject({ why: "not-allowed" });
  const elsewhere = world.mediaServer.says(
    media,
    { closed: true },
    { otherOrganization: other.id },
  );
  await expect(elsewhere).rejects.toMatchObject({ why: "not-allowed" });
  expect(await owner.runningCalls()).toHaveLength(1);
});

test("only one screen is shared at a time", async ({ world }) => {
  const { owner, member, group, host, guest, boss } = await huddle(world);
  const { media, call } = await running(
    world,
    group,
    [host, owner],
    [guest, member],
  );

  await world.mediaServer.says(media, { startedScreen: member.id });
  expect(await boss.hears("screen")).toEqual({
    type: "screen",
    call,
    person: member.id,
    sharing: true,
  });
  await world.mediaServer.says(media, { startedScreen: owner.id });

  expect(await boss.hears("screen")).toEqual({
    type: "screen",
    call,
    person: member.id,
    sharing: false,
  });
  expect(await boss.hears("screen")).toEqual({
    type: "screen",
    call,
    person: owner.id,
    sharing: true,
  });
  expect((await member.runningCalls())[0]?.screenSharedBy).toBe(owner.id);
  await world.mediaServer.says(media, { stoppedScreen: owner.id });
  expect((await member.runningCalls())[0]?.screenSharedBy).toBeNull();
});

test("only the host, group admins and organization admins in the call moderate", async ({
  world,
}) => {
  const { owner, member, admin, group, host, guest, boss } =
    await huddle(world);
  const { media, call } = await running(
    world,
    group,
    [host, owner],
    [guest, member],
  );
  await world.mediaServer.says(media, { startedMicrophone: member.id });

  await expect(guest.mute(call, owner.id, "microphone")).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(boss.mute(call, member.id, "microphone")).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(
    admin.muteInCall(call, member.id, "camera"),
  ).rejects.toMatchObject({ why: "not-allowed" });
  await expect(member.endCallForAll(call)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(member.removeFromCall(call, owner.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await boss.join(call);
  // There is no real participant behind the media server: a moderator gets this far.
  await expect(boss.mute(call, member.id, "microphone")).rejects.toMatchObject({
    why: "not-in-call",
  });
  await expect(
    owner.muteInCall(call, "nobody-in-it", "screen"),
  ).rejects.toMatchObject({ why: "not-in-call" });
});

test("somebody removed from a call can't come back to it", async ({
  world,
}) => {
  const { owner, member, group, host, guest } = await huddle(world);
  const { call } = await running(world, group, [host, owner], [guest, member]);
  await expect(host.removeFromCall(call, owner.id)).rejects.toMatchObject({
    why: "not-allowed",
  });

  await host.removeFromCall(call, member.id);

  expect(
    await guest.hears("call-ended", (h) => h.reason === "removed"),
  ).toEqual({ type: "call-ended", call, reason: "removed" });
  await expect(guest.join(call)).rejects.toMatchObject({
    why: "removed-from-call",
  });
  await expect(member.joinCall(call)).rejects.toMatchObject({
    why: "removed-from-call",
  });
  expect((await owner.runningCalls())[0]?.people).toEqual([owner.id]);
});

test("a moderator ends the call for everybody", async ({ world }) => {
  const { owner, member, group, host, guest } = await huddle(world);
  const { call } = await running(world, group, [host, owner], [guest, member]);

  await owner.endCallForAll(call);

  const ended = {
    type: "call-ended",
    call,
    conversation: group,
    reason: "ended-for-all",
  };
  expect(await guest.hears("call-ended")).toEqual(ended);
  const { message } = await guest.hears("message");
  expect(message.call).toMatchObject({
    call,
    way: "server",
    status: "ended",
    recorded: false,
  });
  expect(await member.runningCalls()).toEqual([]);
  await expect(guest.join(call)).rejects.toMatchObject({ why: "no-such-call" });
});

test("a group call goes on until the last one hangs up", async ({ world }) => {
  const { owner, member, group, host, guest, boss } = await huddle(world);
  const { call } = await running(world, group, [host, owner], [guest, member]);

  boss.forget();
  await host.hangUp(call);
  expect(
    (await boss.hears("call-people", (h) => h.people.length === 1)).people,
  ).toEqual([member.id]);
  await boss.hearsNothing("call-ended");
  await guest.hangUp(call);

  expect(await boss.hears("call-ended")).toMatchObject({
    call,
    reason: "ended",
  });
});

test("declining a group call leaves it running", async ({ world }) => {
  const { owner, group, host, guest } = await huddle(world);
  const { call } = await host.call(group, false);
  await guest.hears("ringing");

  await guest.reject(call);

  expect(await guest.hears("call-ended")).toEqual({
    type: "call-ended",
    call,
    reason: "rejected",
  });
  expect((await owner.runningCalls()).map((c) => c.call)).toEqual([call]);
});

test("a call ends when the media server closes it", async ({ world }) => {
  const { owner, group, host, guest } = await huddle(world);
  const { media, call } = await running(world, group, [host, owner]);

  await world.mediaServer.says(media, { closed: true });

  expect(await guest.hears("call-ended")).toMatchObject({
    call,
    reason: "ended",
  });
  expect((await guest.hears("message")).message.call).toMatchObject({
    status: "missed",
    seconds: 0,
  });
});

test("the organization decides what may be sent, and whether there are group calls", async ({
  world,
}) => {
  const { owner, group, host } = await huddle(world);
  await owner.changeSettings({ screenShare: false, video: false });
  const started = await host.call(group, false);
  expect(mediaOf(started).maySend).toEqual(["microphone"]);
  await host.endForAll(started.call);

  await owner.changeSettings({ groupCalls: false });

  await expect(host.call(group, false)).rejects.toMatchObject({
    why: "group-calls-disabled",
  });
});

test("a call has room for as many as the organization allows", async ({
  world,
}) => {
  const { owner, member, admin, group, host, guest } = await huddle(world);
  await owner.changeSettings({ maxCallPeople: 2 });
  const { call } = await running(world, group, [host, owner], [guest, member]);

  await expect(admin.joinCall(call)).rejects.toMatchObject({
    why: "call-full",
  });
  await expect(member.joinCall(call)).resolves.toMatchObject({ call });
});

test("nobody is in two calls", async ({ world }) => {
  const { owner, member, group, host, guest } = await huddle(world);
  const second = (await owner.createGroup("Second", [member.id])).id;
  await running(world, group, [host, owner]);
  const other = await guest.call(second, false);

  await expect(host.join(other.call)).rejects.toMatchObject({
    why: "already-in-call",
  });
  await expect(host.call(second, false)).rejects.toMatchObject({
    why: "call-running",
  });
});

test("a group of up to 16 rings", async ({ world }) => {
  test.slow();
  const { owner } = await world.organization();
  const members = await Promise.all(
    Array.from({ length: 15 }, () => world.member(owner)),
  );
  const group = await owner.createGroup(
    "Sixteen",
    members.map((m) => m.id),
  );
  const [first] = members;
  if (first === undefined) throw new Error("no member");
  const device = await first.connect();

  await (await owner.connect()).call(group.id, false);

  expect(await device.hears("ringing")).toMatchObject({
    conversation: group.id,
  });
});

test("a group of more than 16 doesn't ring", async ({ world }) => {
  test.slow();
  const { owner } = await world.organization();
  const members = await Promise.all(
    Array.from({ length: 16 }, () => world.member(owner)),
  );
  const group = await owner.createGroup(
    "Seventeen",
    members.map((m) => m.id),
  );
  const [first] = members;
  if (first === undefined) throw new Error("no member");
  const device = await first.connect();

  await (await owner.connect()).call(group.id, false);

  expect(await device.hears("call-started")).toMatchObject({
    conversation: group.id,
  });
  await device.hearsNothing("ringing");
});
