import { anyId, anyTime, PNG, textMessage } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import type { World } from "./support/world.ts";

/** Two people with a conversation, both connected. */
async function two(world: World) {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const { id } = await owner.writeTo(member.id);
  return {
    owner,
    member,
    conversation: id,
    mine: await owner.connect(),
    theirs: await member.connect(),
  };
}

test("a message arrives at the other person and at one's own other device", async ({
  world,
}) => {
  const { owner, conversation, mine, theirs } = await two(world);
  const phone = await (await world.signIn(owner, "phone")).connect();

  const sent = await mine.send(conversation, { text: "hello" });

  expect(sent).toEqual(textMessage(owner, conversation, 1, "hello"));
  expect(await theirs.hears("message")).toEqual({
    type: "message",
    message: sent,
  });
  expect(await phone.hears("message")).toEqual({
    type: "message",
    message: sent,
  });
  expect(Date.now() - Date.parse(sent.sentAt)).toBeLessThan(60_000);
});

test("a message sent twice with the same ID is there once", async ({
  world,
}) => {
  const { member, conversation, mine, theirs } = await two(world);
  const key = `app-${String(Date.now())}`;
  const first = await mine.send(conversation, { text: "once", key });

  expect(await mine.send(conversation, { text: "once", key })).toEqual(first);

  expect(await member.messages(conversation)).toEqual([first]);
  await theirs.hears("message");
  await theirs.hearsNothing("message");
  await expect(
    theirs.send(conversation, { text: "mine", key }),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("messages are numbered without gaps, also when two write at once", async ({
  world,
}) => {
  const { member, conversation, mine, theirs } = await two(world);

  await Promise.all(
    [1, 2, 3, 4, 5].flatMap((i) =>
      [mine, theirs].map((d) => d.send(conversation, { text: String(i) })),
    ),
  );

  const numbers = (await member.messages(conversation)).map((m) => m.number);
  expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test("a message has at most 10,000 characters and is never empty", async ({
  world,
}) => {
  const { conversation, mine } = await two(world);

  expect(
    (await mine.send(conversation, { text: "x".repeat(10_000) })).text,
  ).toHaveLength(10_000);

  await expect(
    mine.send(conversation, { text: "x".repeat(10_001) }),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(mine.send(conversation, { text: "   " })).rejects.toMatchObject({
    why: "invalid",
  });
  expect(await mine.send(conversation, { kind: "like" })).toMatchObject({
    kind: "like",
    text: null,
  });
});

test("only admins write in a channel", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const channel = await owner.createGroup("News", [member.id], "channel");
  const reader = await member.connect();
  const writer = await owner.connect();

  await expect(
    reader.send(channel.id, { text: "may I?" }),
  ).rejects.toMatchObject({ why: "channel-read-only" });

  await writer.send(channel.id, { text: "news" });
  expect((await reader.hears("message")).message.text).toBe("news");
});

test("a reply quotes a message of the same conversation", async ({ world }) => {
  const { owner, member, conversation, mine, theirs } = await two(world);
  const question = await mine.send(conversation, { text: "when?" });
  const group = await owner.createGroup("Team", [member.id]);

  const reply = await theirs.send(conversation, {
    text: "now",
    replyTo: question.id,
  });

  expect(reply.replyTo).toEqual({
    id: question.id,
    from: owner.id,
    kind: "text",
    text: "when?",
  });
  await expect(
    theirs.send(group.id, { text: "no", replyTo: question.id }),
  ).rejects.toMatchObject({ why: "invalid" });
  await mine.delete(question.id);
  expect((await member.messages(conversation)).at(-1)?.replyTo).toMatchObject({
    text: null,
  });
});

test("a message can carry one's own uploaded file, and no other", async ({
  world,
}) => {
  const { owner, conversation, mine, theirs } = await two(world);
  const file = await owner.upload("dot.png", PNG);

  const sent = await mine.send(conversation, { kind: "image", file: file.id });

  expect(sent).toMatchObject({
    kind: "image",
    text: null,
    file: { ...file, id: file.id },
  });
  await expect(
    theirs.send(conversation, { kind: "image", file: file.id }),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("the history is read in pages, the oldest first", async ({ world }) => {
  const { member, conversation, mine } = await two(world);
  for (const text of ["a", "b", "c", "d"])
    await mine.send(conversation, { text });

  const texts = async (page: { before?: number; limit?: number }) =>
    (await member.messages(conversation, page)).map((m) => m.text);

  expect(await texts({ limit: 2 })).toEqual(["c", "d"]);
  expect(await texts({ before: 3, limit: 2 })).toEqual(["a", "b"]);
  expect(await texts({ before: 1 })).toEqual([]);
  await expect(
    member.messages(conversation, { limit: 201 }),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("only the sender edits, and everybody sees the change", async ({
  world,
}) => {
  const { member, conversation, mine, theirs } = await two(world);
  const message = await mine.send(conversation, { text: "helo" });
  await expect(theirs.edit(message.id, "hacked")).rejects.toMatchObject({
    why: "not-allowed",
  });

  await mine.edit(message.id, "hello");

  const changed = {
    ...message,
    text: "hello",
    editedAt: anyTime,
    changedAt: anyTime,
  };
  expect((await theirs.hears("message-changed")).message).toEqual(changed);
  expect(await member.messages(conversation)).toEqual([changed]);
  await expect(mine.edit(message.id, "")).rejects.toMatchObject({
    why: "invalid",
  });
});

test("a file or a deleted message can't be edited", async ({ world }) => {
  const { owner, conversation, mine } = await two(world);
  const file = await mine.send(conversation, {
    kind: "file",
    file: (await owner.upload("a.txt", Buffer.from("a"))).id,
  });
  const gone = await mine.send(conversation, { text: "gone" });
  await mine.delete(gone.id);

  await expect(mine.edit(file.id, "x")).rejects.toMatchObject({
    why: "invalid",
  });
  await expect(mine.edit(gone.id, "x")).rejects.toMatchObject({
    why: "invalid",
  });
});

test("a deleted message stays in its place without its content", async ({
  world,
}) => {
  const { owner, member, conversation, mine, theirs } = await two(world);
  const file = await owner.upload("dot.png", PNG);
  const message = await mine.send(conversation, {
    kind: "image",
    text: "look",
    file: file.id,
  });
  await expect(theirs.delete(message.id)).rejects.toMatchObject({
    why: "not-allowed",
  });

  await mine.delete(message.id);
  await mine.delete(message.id);

  const gone = {
    ...message,
    text: null,
    file: null,
    deletedAt: anyTime,
    changedAt: anyTime,
  };
  expect((await theirs.hears("message-changed")).message).toEqual(gone);
  expect(await member.messages(conversation)).toEqual([gone]);
});

test("admins of a group delete the messages of others, but don't edit them", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const third = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id, third.id]);
  const writer = await member.connect();
  const admin = await owner.connect();
  const message = await writer.send(group.id, { text: "oops" });

  await expect(
    (await third.connect()).delete(message.id),
  ).rejects.toMatchObject({ why: "not-allowed" });
  await expect(admin.edit(message.id, "x")).rejects.toMatchObject({
    why: "not-allowed",
  });
  await admin.delete(message.id);
  expect((await owner.messages(group.id))[0]?.text).toBeNull();
});

test("a message of another organization can't be changed", async ({
  world,
}) => {
  const { conversation, mine } = await two(world);
  const other = await world.organization("Other");
  const stranger = await other.owner.connect();
  const message = await mine.send(conversation, { text: "ours" });

  await expect(stranger.edit(message.id, "theirs")).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(stranger.delete(message.id)).rejects.toMatchObject({
    why: "not-found",
  });
  await stranger.hearsNothing("message");
});

test("receipts say how far a message came, and only go up", async ({
  world,
}) => {
  const { owner, member, conversation, mine, theirs } = await two(world);
  await mine.send(conversation, { text: "1" });
  await mine.send(conversation, { text: "2" });
  const receipt = { type: "receipt", conversation, person: member.id };

  await theirs.markDelivered(conversation, 2);
  expect(await mine.hears("receipt")).toEqual({
    ...receipt,
    delivered: 2,
    read: 0,
  });
  await theirs.markRead(conversation, 1);
  expect(await mine.hears("receipt")).toEqual({
    ...receipt,
    delivered: 2,
    read: 1,
  });
  await theirs.markRead(conversation, 99);
  expect(await mine.hears("receipt")).toEqual({
    ...receipt,
    delivered: 2,
    read: 2,
  });
  await theirs.markRead(conversation, 0);
  expect(await mine.hears("receipt")).toEqual({
    ...receipt,
    delivered: 2,
    read: 2,
  });
  const [writer] = (await owner.conversation(conversation)).people.filter(
    (p) => p.person === owner.id,
  );
  expect(writer).toEqual({
    person: owner.id,
    role: "member",
    delivered: 2,
    read: 2,
  });
});

test("the unread messages are counted until they are read", async ({
  world,
}) => {
  const { member, conversation, mine, theirs } = await two(world);
  await mine.send(conversation, { text: "1" });
  await mine.send(conversation, { text: "2" });
  expect((await member.conversation(conversation)).unread).toBe(2);

  await theirs.markRead(conversation, 2);

  await expect
    .poll(async () => (await member.conversation(conversation)).unread)
    .toBe(0);
});

test("receipts and typing of somebody outside are ignored", async ({
  world,
}) => {
  const { owner, conversation, mine } = await two(world);
  const outsider = await (await world.member(owner)).connect();

  await outsider.markRead(conversation, 1);
  await outsider.typing(conversation, true);

  await mine.hearsNothing("receipt");
  await mine.hearsNothing("typing");
});

test("the others see that somebody types, and when they stop", async ({
  world,
}) => {
  const { owner, conversation, mine, theirs } = await two(world);

  await mine.typing(conversation, true);
  expect(await theirs.hears("typing")).toEqual({
    type: "typing",
    conversation,
    person: owner.id,
    typing: true,
  });
  await mine.typing(conversation, false);
  expect(await theirs.hears("typing")).toMatchObject({ typing: false });
  await mine.hearsNothing("typing");
});

test("one can nudge the other person of a direct conversation, not too often", async ({
  world,
}) => {
  const { owner, conversation, mine, theirs } = await two(world);

  await mine.nudge(conversation);

  expect(await theirs.hears("nudge")).toEqual({
    type: "nudge",
    conversation,
    from: owner.id,
  });
  const results = await Promise.allSettled(
    Array.from({ length: 10 }, () => mine.nudge(conversation)),
  );
  expect(results.filter((r) => r.status === "rejected").length).toBeGreaterThan(
    0,
  );
  await expect(mine.nudge(conversation)).rejects.toMatchObject({
    why: "too-many",
  });
});

test("a nudge in a group does nothing, and somebody outside can't nudge", async ({
  world,
}) => {
  const { owner, member, conversation, mine, theirs } = await two(world);
  const group = await owner.createGroup("Team", [member.id]);
  const outsider = await (await world.member(owner)).connect();

  await mine.nudge(group.id);

  await theirs.hearsNothing("nudge");
  await expect(outsider.nudge(conversation)).rejects.toMatchObject({
    why: "not-found",
  });
});

test("somebody who sends very many messages at once is slowed down", async ({
  world,
}) => {
  const { conversation, mine } = await two(world);

  const results = await Promise.allSettled(
    Array.from({ length: 130 }, () =>
      mine.send(conversation, { text: "spam" }),
    ),
  );

  const refused = results.filter((r) => r.status === "rejected");
  expect(refused.length).toBeGreaterThanOrEqual(10);
  expect(refused[0]?.reason).toMatchObject({ why: "too-many" });
});

test("messages of the other kinds keep their kind", async ({ world }) => {
  const { owner, conversation, mine } = await two(world);
  const file = await owner.upload("dot.png", PNG);

  for (const kind of ["file", "audio", "voice", "video"] as const) {
    expect(
      await mine.send(conversation, { kind, file: file.id }),
    ).toMatchObject({ kind, id: anyId });
  }
});
