import { wayApart } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import { huddle, running } from "./support/huddle.ts";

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
  const { way, rest } = wayApart(message.call);
  expect(rest).toMatchObject({ call, status: "ended", recorded: false });
  expect(await member.runningCalls()).toEqual([]);
  await expect(guest.join(call)).rejects.toMatchObject({ why: "no-such-call" });
  expect(way).toBe("server");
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
