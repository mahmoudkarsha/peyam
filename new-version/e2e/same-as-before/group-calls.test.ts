import { anyId, anyTime } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import { ALL_SOURCES, huddle, mediaOf, running } from "./support/huddle.ts";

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
