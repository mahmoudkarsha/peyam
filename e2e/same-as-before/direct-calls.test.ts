import { wayApart } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import type { Device, World } from "./support/world.ts";

/** Two people with a direct conversation, both connected. */
async function two(world: World) {
  const { id: organization, owner } = await world.organization();
  const member = await world.member(owner);
  const { id } = await owner.writeTo(member.id);
  return {
    organization,
    owner,
    member,
    conversation: id,
    caller: await owner.connect(),
    callee: await member.connect(),
  };
}

async function ringAndAnswer(
  caller: Device,
  callee: Device,
  conversation: string,
): Promise<string> {
  const call = await caller.ring(conversation, {
    video: false,
    offer: "offer",
  });
  await callee.hears("ringing");
  await callee.answer(call, "answer");
  await caller.hears("answered");
  return call;
}

test("a signed-in device learns how to reach the other side", async ({
  world,
}) => {
  const { owner } = await world.organization();

  const network = await owner.network();

  expect(network.validSeconds).toBe(3600);
  expect(network.servers).toEqual([
    { urls: ["stun:localhost:3478"] },
    {
      urls: [
        "turn:localhost:3478?transport=udp",
        "turn:localhost:3478?transport=tcp",
      ],
      username: expect.stringMatching(new RegExp(`^\\d+:${owner.id}$`)),
      password: expect.stringMatching(/^.{20,}$/),
    },
  ]);
  await owner.signOut();
  await expect(owner.network()).rejects.toMatchObject({ why: "not-signed-in" });
});

test("a call between two people goes from one to the other", async ({
  world,
}) => {
  const { conversation, caller } = await two(world);

  const started = await caller.call(conversation, true);

  const direct = {
    call: "",
    conversation,
    way: "direct",
    video: true,
    recorded: false,
    media: null,
  };
  expect(started).toEqual(direct);
});

test("the other person hears the ringing, and a woken phone can ask for it", async ({
  world,
}) => {
  const { owner, member, conversation, caller, callee } = await two(world);

  const call = await caller.ring(conversation, { video: true, offer: "offer" });

  const ringing = {
    call,
    conversation,
    from: owner.id,
    video: true,
    offer: "offer",
  };
  expect(await callee.hears("ringing")).toEqual({
    type: "ringing",
    ...ringing,
    way: "direct",
    recorded: false,
  });
  expect(await member.ringingCall()).toEqual(ringing);
  expect(await owner.ringingCall()).toBeNull();
});

test("answering connects the two and passes on their routes", async ({
  world,
}) => {
  const { member, conversation, caller, callee } = await two(world);
  const call = await caller.ring(conversation, {
    video: false,
    offer: "offer",
  });
  await callee.hears("ringing");
  await caller.sendRoute(call, "route-before-answer");

  await callee.answer(call, "answer");

  expect(await caller.hears("answered")).toEqual({
    type: "answered",
    call,
    answer: "answer",
  });
  expect(await callee.hears("route")).toEqual({
    type: "route",
    call,
    route: "route-before-answer",
  });
  await callee.sendRoute(call, "route-back");
  expect(await caller.hears("route")).toEqual({
    type: "route",
    call,
    route: "route-back",
  });
  expect(await member.ringingCall()).toBeNull();
});

test("the callee's other devices stop ringing when one answers", async ({
  world,
}) => {
  const { member, conversation, caller, callee } = await two(world);
  const phone = await (await world.signIn(member, "phone")).connect();
  const call = await caller.ring(conversation, {
    video: false,
    offer: "offer",
  });
  await phone.hears("ringing");

  await callee.answer(call, "answer");

  expect(await phone.hears("call-ended")).toEqual({
    type: "call-ended",
    call,
    reason: "answered-elsewhere",
  });
  await callee.hearsNothing("call-ended");
});

test("only the callee answers a call, and only once", async ({ world }) => {
  const { owner, conversation, caller, callee } = await two(world);
  const third = await (await world.member(owner)).connect();
  const other = await world.organization("Other");
  const call = await caller.ring(conversation, {
    video: false,
    offer: "offer",
  });
  await callee.hears("ringing");

  for (const device of [caller, third, await other.owner.connect()]) {
    await expect(device.answer(call, "x")).rejects.toMatchObject({
      why: "no-such-call",
    });
  }
  await callee.answer(call, "answer");
  await expect(callee.answer(call, "again")).rejects.toMatchObject({
    why: "no-longer-valid",
  });
});

test("a call that is hung up is logged with its length", async ({ world }) => {
  const { owner, member, conversation, caller, callee } = await two(world);
  const call = await ringAndAnswer(caller, callee, conversation);

  await caller.hangUp(call);

  expect(await callee.hears("call-ended")).toEqual({
    type: "call-ended",
    call,
    reason: "ended",
  });
  const { message } = await callee.hears(
    "message",
    (h) => h.message.kind === "call",
  );
  expect(message).toMatchObject({ from: owner.id, text: null, number: 1 });
  const { way, rest } = wayApart(message.call);
  expect(rest).toEqual({
    call,
    video: false,
    status: "ended",
    seconds: expect.any(Number),
    recorded: false,
  });
  expect((await member.messages(conversation)).map((m) => m.kind)).toEqual([
    "call",
  ]);
  expect(way).toBe("direct");
});

test("a rejected call is logged as missed", async ({ world }) => {
  const { conversation, caller, callee } = await two(world);
  const call = await caller.ring(conversation, { video: true, offer: "offer" });
  await callee.hears("ringing");

  await callee.reject(call);

  expect(await caller.hears("call-ended")).toEqual({
    type: "call-ended",
    call,
    reason: "rejected",
  });
  const { message } = await caller.hears("message");
  const { way, rest } = wayApart(message.call);
  expect(rest).toEqual({
    call,
    video: true,
    status: "missed",
    seconds: 0,
    recorded: false,
  });
  expect(way).toBe("direct");
});

test("a person has one call at a time", async ({ world }) => {
  const { owner, member, conversation, caller, callee } = await two(world);
  const third = await world.member(owner);
  const toThird = (await owner.writeTo(third.id)).id;
  const fromThird = await third.connect();
  const toMember = (await third.writeTo(member.id)).id;
  await ringAndAnswer(caller, callee, conversation);

  const offer = { video: false, offer: "offer" };
  await expect(caller.ring(toThird, offer)).rejects.toMatchObject({
    why: "already-in-call",
  });
  await expect(fromThird.ring(toMember, offer)).rejects.toMatchObject({
    why: "busy",
  });
});

test("somebody outside the call can't end it", async ({ world }) => {
  const { owner, conversation, caller, callee } = await two(world);
  const third = await (await world.member(owner)).connect();
  const call = await ringAndAnswer(caller, callee, conversation);

  await third.hangUp(call);
  await third.reject(call);
  await third.sendRoute(call, "intruder");

  await callee.hearsNothing("call-ended");
  await callee.hearsNothing("route");
});

test("there are no calls in channels, to groups from one device, or for outsiders", async ({
  world,
}) => {
  const { owner, member, conversation } = await two(world);
  const channel = await owner.createGroup("News", [member.id], "channel");
  const group = await owner.createGroup("Team", [member.id]);
  const device = await owner.connect();
  const outsider = await (await world.member(owner)).connect();
  const offer = { video: false, offer: "offer" };

  await expect(device.call(channel.id, false)).rejects.toMatchObject({
    why: "calls-not-in-channels",
  });
  await expect(device.ring(channel.id, offer)).rejects.toMatchObject({
    why: "calls-not-in-channels",
  });
  await expect(device.ring(group.id, offer)).rejects.toMatchObject({
    why: "invalid",
  });
  await expect(outsider.ring(conversation, offer)).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(outsider.call(conversation, false)).rejects.toMatchObject({
    why: "no-such-call",
  });
});

test("an organization can switch calls or video off", async ({ world }) => {
  const { owner, conversation, caller } = await two(world);
  await owner.changeSettings({ video: false });
  const video = { video: true, offer: "offer" };
  await expect(caller.call(conversation, true)).rejects.toMatchObject({
    why: "video-disabled",
  });
  await expect(caller.ring(conversation, video)).rejects.toMatchObject({
    why: "video-disabled",
  });
  expect((await caller.call(conversation, false)).way).toBe("direct");

  await owner.changeSettings({ calls: false });

  await expect(caller.call(conversation, false)).rejects.toMatchObject({
    why: "calls-disabled",
  });
  await expect(
    caller.ring(conversation, { video: false, offer: "o" }),
  ).rejects.toMatchObject({ why: "calls-disabled" });
});

test("a shared screen is shown to the other, unless the organization forbids it", async ({
  world,
}) => {
  const { owner, conversation, caller, callee } = await two(world);
  const call = await ringAndAnswer(caller, callee, conversation);

  await caller.shareScreen(call, true);
  expect(await callee.hears("screen")).toEqual({
    type: "screen",
    call,
    person: owner.id,
    sharing: true,
  });
  await owner.changeSettings({ screenShare: false });

  await expect(caller.shareScreen(call, true)).rejects.toMatchObject({
    why: "screen-share-disabled",
  });
  await caller.shareScreen(call, false);
  expect(await callee.hears("screen")).toMatchObject({ sharing: false });
  await expect(caller.shareScreen("no-such-call", true)).rejects.toMatchObject({
    why: "no-such-call",
  });
});

test("a call ends when the device in it disconnects", async ({ world }) => {
  const { conversation, caller, callee } = await two(world);
  const call = await ringAndAnswer(caller, callee, conversation);

  await caller.disconnect();

  expect(await callee.hears("call-ended")).toEqual({
    type: "call-ended",
    call,
    reason: "failed",
  });
});

test("removing somebody from the organization ends their call", async ({
  world,
}) => {
  const { owner, member, conversation, caller, callee } = await two(world);
  const call = await ringAndAnswer(caller, callee, conversation);

  await owner.removeMember(member.id);

  await callee.isCutOff();
  expect(await caller.hears("call-ended")).toMatchObject({
    call,
    reason: "failed",
  });
});

test("a call that nobody answers rings for 45 seconds and is missed", async ({
  world,
}) => {
  test.setTimeout(75_000);
  const { conversation, caller, callee } = await two(world);
  const since = Date.now();

  const call = await caller.ring(conversation, {
    video: false,
    offer: "offer",
  });
  await callee.hears("ringing");
  await caller.hearsNothing("call-ended");

  // A device waits 10 seconds for what it should hear, so it is asked a few times.
  await expect(async () => {
    expect(await caller.hears("call-ended")).toEqual({
      type: "call-ended",
      call,
      reason: "no-answer",
    });
  }).toPass({ timeout: 60_000 });
  expect(Date.now() - since).toBeGreaterThan(43_000);
});
