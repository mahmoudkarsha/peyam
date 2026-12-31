import { PNG } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import type { World } from "./support/world.ts";

/** A writer who is connected, and a reader whose browser gets push messages while they are away. */
async function away(world: World) {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const receiver = await world.pushReceiver();
  await member.subscribeBrowser(receiver);
  const conversation = (await owner.writeTo(member.id)).id;
  return {
    owner,
    member,
    receiver,
    conversation,
    writer: await owner.connect(),
  };
}

test("the version says which ways of push it has", async ({ world }) => {
  const { owner } = await world.organization();

  expect(await owner.pushSettings()).toEqual({
    browser: { enabled: true, key: expect.stringMatching(/^[\w-]{80,}$/) },
    phone: { enabled: false },
  });
  await owner.signOut();
  await expect(owner.pushSettings()).rejects.toMatchObject({
    why: "not-signed-in",
  });
});

test("somebody who is away gets a push message with the writer and the text", async ({
  world,
}) => {
  const { owner, receiver, conversation, writer } = await away(world);

  await writer.send(conversation, { text: "are you there?" });

  expect(await receiver.next()).toEqual({
    title: owner.name,
    body: "are you there?",
    conversation,
  });
});

test("long texts are cut, a like and a file are named", async ({ world }) => {
  const { owner, receiver, conversation, writer } = await away(world);

  await writer.send(conversation, { text: "y".repeat(200) });
  expect((await receiver.next()).body).toBe("y".repeat(140));
  await writer.send(conversation, { kind: "like" });
  expect((await receiver.next()).body).toBe("\u{1F44D}");
  const file = await owner.upload("plan.png", PNG);
  await writer.send(conversation, { kind: "image", file: file.id });
  expect((await receiver.next()).body).toBe("\u{1F4CE} plan.png");
});

test("a push message of a group names the group and the writer", async ({
  world,
}) => {
  const { owner, member, receiver, writer } = await away(world);
  const group = await owner.createGroup("Team", [member.id]);

  await writer.send(group.id, { text: "meeting" });

  expect(await receiver.next()).toEqual({
    title: `Team: ${owner.name}`,
    body: "meeting",
    conversation: group.id,
  });
});

test("no push message for somebody who is connected, or for the writer", async ({
  world,
}) => {
  const { owner, member, receiver, conversation, writer } = await away(world);
  const own = await world.pushReceiver();
  await owner.subscribeBrowser(own);
  const device = await member.connect();

  await writer.send(conversation, { text: "you see this" });
  await device.hears("message");

  await receiver.nothing();
  await own.nothing();
});

test("an ended subscription gets nothing", async ({ world }) => {
  const { member, receiver, conversation, writer } = await away(world);

  await member.unsubscribeBrowser(receiver);
  await writer.send(conversation, { text: "silence" });

  await receiver.nothing();
});

test("nobody ends the subscription of somebody else", async ({ world }) => {
  const { owner, receiver, conversation, writer } = await away(world);

  await owner.unsubscribeBrowser(receiver);
  await writer.send(conversation, { text: "still here" });

  expect((await receiver.next()).body).toBe("still here");
});

test("a phone registers for push messages and unregisters", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const phone = await world.signIn(owner, "phone");
  const token = `token-${String(Date.now())}`;

  await expect(phone.registerPhone(token, "android")).resolves.toBeUndefined();
  await expect(phone.unregisterPhone(token)).resolves.toBeUndefined();
  await expect(phone.registerPhone("short", "ios")).rejects.toMatchObject({
    why: "invalid",
  });
  await expect(phone.unregisterPhone("short")).rejects.toMatchObject({
    why: "invalid",
  });
});

test("push subscriptions need a session", async ({ world }) => {
  const { owner } = await world.organization();
  const receiver = await world.pushReceiver();
  await owner.signOut();

  await expect(owner.subscribeBrowser(receiver)).rejects.toMatchObject({
    why: "not-signed-in",
  });
  await expect(owner.unsubscribeBrowser(receiver)).rejects.toMatchObject({
    why: "not-signed-in",
  });
  await expect(
    owner.registerPhone("token-1234567890", "android"),
  ).rejects.toMatchObject({ why: "not-signed-in" });
});

test("a member of a group of more than 16 who is away hears of its call by push", async ({
  world,
}) => {
  test.slow();
  const { owner } = await world.organization();
  const members = await Promise.all(
    Array.from({ length: 16 }, () => world.member(owner)),
  );
  const reader = members[0];
  if (reader === undefined) throw new Error("no member");
  const receiver = await world.pushReceiver();
  await reader.subscribeBrowser(receiver);
  const group = await owner.createGroup(
    "All",
    members.map((m) => m.id),
  );

  await (await owner.connect()).call(group.id, false);

  expect(await receiver.next()).toEqual({
    title: "All",
    body: `\u{1F4DE} ${owner.name}`,
    conversation: group.id,
  });
});
