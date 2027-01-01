import { anyId, anyTime, PNG, textMessage } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";

test("writing to a colleague opens one conversation for the two, once", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  expect(await owner.conversations()).toEqual([]);

  const conversation = await owner.writeTo(member.id);

  const mine = { role: "member", delivered: 0, read: 0 };
  expect({
    ...conversation,
    people: conversation.people.toSorted((a, b) =>
      a.person.localeCompare(b.person),
    ),
  }).toEqual({
    id: anyId,
    kind: "direct",
    name: null,
    picture: null,
    createdBy: owner.id,
    lastNumber: 0,
    lastMessage: null,
    lastMessageAt: null,
    myRole: "member",
    unread: 0,
    people: [owner.id, member.id]
      .toSorted()
      .map((person) => ({ person, ...mine })),
    peopleCount: 2,
    createdAt: anyTime,
  });
  expect((await member.writeTo(owner.id)).id).toBe(conversation.id);
  expect(Date.now() - Date.parse(conversation.createdAt)).toBeLessThan(60_000);
});

test("nobody writes to themselves or to somebody of another organization", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const other = await world.organization("Other");

  await expect(owner.writeTo(owner.id)).rejects.toMatchObject({
    why: "invalid",
  });
  await expect(owner.writeTo(other.owner.id)).rejects.toMatchObject({
    why: "not-found",
  });
});

test("a conversation is not found by others, inside or outside the organization", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const outsider = await world.member(owner);
  const other = await world.organization("Other");
  const conversation = await owner.writeTo(member.id);

  for (const person of [outsider, other.owner]) {
    await expect(person.conversation(conversation.id)).rejects.toMatchObject({
      why: "not-found",
    });
    await expect(person.messages(conversation.id)).rejects.toMatchObject({
      why: "not-found",
    });
    await expect(
      (await person.connect()).send(conversation.id, { text: "x" }),
    ).rejects.toMatchObject({ why: "not-found" });
  }
});

test("the owner creates a group, and its members hear of it", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const device = await member.connect();

  const group = await owner.createGroup("Team", [
    member.id,
    member.id,
    owner.id,
  ]);

  expect(group).toMatchObject({
    kind: "group",
    name: "Team",
    myRole: "admin",
    peopleCount: 2,
    createdBy: owner.id,
  });
  const heard = await device.hears(
    "conversation",
    (h) => h.conversation.id === group.id,
  );
  expect(heard.conversation).toMatchObject({
    name: "Team",
    myRole: "member",
    peopleCount: 2,
    unread: 0,
  });
});

test("people of another organization are left out of a group", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const other = await world.organization("Other");

  const group = await owner.createGroup("Closed", [other.owner.id]);

  expect(group.people.map((p) => p.person)).toEqual([owner.id]);
  await expect(other.owner.conversation(group.id)).rejects.toMatchObject({
    why: "not-found",
  });
});

test("a member creates groups only when they were given that right", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  await expect(member.createGroup("Mine", [])).rejects.toMatchObject({
    why: "cannot-create-groups",
  });
  await expect(member.createGroup("Mine", [], "channel")).rejects.toMatchObject(
    { why: "cannot-create-groups" },
  );

  await owner.changeMember(member.id, { canCreateGroups: true });

  expect(await member.createGroup("Mine", [])).toMatchObject({
    kind: "group",
    myRole: "admin",
    peopleCount: 1,
  });
  await expect(member.createGroup("", [])).rejects.toMatchObject({
    why: "invalid",
  });
});

test("the list has the conversation with the newest message first", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const direct = await owner.writeTo(member.id);
  const group = await owner.createGroup("Team", [member.id]);
  const device = await owner.connect();
  await device.send(group.id, { text: "first" });

  await device.send(direct.id, { text: "second" });

  const list = await member.conversations();
  expect(list.map((c) => c.id)).toEqual([direct.id, group.id]);
  expect(list[0]?.lastMessage).toEqual(
    textMessage(owner, direct.id, 1, "second"),
  );
  expect(list[0]).toMatchObject({
    lastNumber: 1,
    unread: 1,
    lastMessageAt: anyTime,
  });
});

test("admins of a group rename it, others and direct conversations can't", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);
  const direct = await owner.writeTo(member.id);
  const device = await member.connect();

  expect(
    await owner.changeConversation(group.id, { name: "Renamed" }),
  ).toMatchObject({ name: "Renamed" });

  expect((await device.hears("conversation")).conversation.name).toBe(
    "Renamed",
  );
  await expect(
    member.changeConversation(group.id, { name: "No" }),
  ).rejects.toMatchObject({ why: "not-allowed" });
  await expect(
    owner.changeConversation(direct.id, { name: "No" }),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("a group gets a picture that its organization sees", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const other = await world.organization("Other");
  const group = await owner.createGroup("Team", [member.id]);
  const file = await owner.upload("team.png", PNG, "group-picture");

  expect(
    await owner.changeConversation(group.id, { picture: file.id }),
  ).toMatchObject({ picture: file.id });
  expect((await member.download(file.id)).bytes).toEqual(PNG);
  await expect(other.owner.download(file.id)).rejects.toMatchObject({
    why: "not-found",
  });
  expect(
    await owner.changeConversation(group.id, { picture: null }),
  ).toMatchObject({ picture: null });
});

test("an admin deletes a group, and everybody hears that it is gone", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);
  const direct = await owner.writeTo(member.id);
  const device = await member.connect();
  await expect(member.deleteConversation(group.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(owner.deleteConversation(direct.id)).rejects.toMatchObject({
    why: "invalid",
  });

  await owner.deleteConversation(group.id);

  expect(await device.hears("conversation-gone")).toEqual({
    type: "conversation-gone",
    conversation: group.id,
  });
  await expect(owner.conversation(group.id)).rejects.toMatchObject({
    why: "not-found",
  });
});

test("somebody added later sees only what comes after", async ({ world }) => {
  const { owner } = await world.organization();
  const late = await world.member(owner);
  const group = await owner.createGroup("Team", []);
  const device = await owner.connect();
  await device.send(group.id, { text: "before" });

  await owner.addPeople(group.id, [late.id]);

  expect(await late.conversation(group.id)).toMatchObject({
    lastNumber: 1,
    unread: 0,
    lastMessage: null,
  });
  await device.send(group.id, { text: "after" });
  expect(await late.messages(group.id)).toEqual([
    textMessage(owner, group.id, 2, "after"),
  ]);
  expect((await late.conversation(group.id)).unread).toBe(1);
});

test("only admins add people, and never to a direct conversation", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const third = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);
  const direct = await owner.writeTo(member.id);

  await expect(member.addPeople(group.id, [third.id])).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(owner.addPeople(direct.id, [third.id])).rejects.toMatchObject({
    why: "invalid",
  });
  expect((await owner.addPeople(group.id, [member.id])).peopleCount).toBe(2);
});

test("somebody removed from a group hears nothing of it any more", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const third = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id, third.id]);
  const writer = await owner.connect();
  const device = await member.connect();
  await expect(
    third.removeFromConversation(group.id, member.id),
  ).rejects.toMatchObject({ why: "not-allowed" });

  await owner.removeFromConversation(group.id, member.id);

  await device.hears("conversation-gone", (h) => h.conversation === group.id);
  await writer.send(group.id, { text: "without you" });
  await device.hearsNothing("message");
  await expect(member.conversation(group.id)).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(
    owner.removeFromConversation(group.id, member.id),
  ).rejects.toMatchObject({ why: "not-found" });
});

test("when the last admin leaves, the oldest member becomes admin", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const oldest = await world.member(owner);
  const newer = await world.member(owner);
  const group = await owner.createGroup("Team", [oldest.id]);
  await owner.addPeople(group.id, [newer.id]);

  await owner.removeFromConversation(group.id, owner.id);

  expect(await oldest.conversation(group.id)).toMatchObject({
    myRole: "admin",
    peopleCount: 2,
  });
  expect(await newer.conversation(group.id)).toMatchObject({
    myRole: "member",
  });
});

test("when the last person leaves, the group is deleted", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);

  await member.removeFromConversation(group.id, member.id);
  await owner.removeFromConversation(group.id, owner.id);

  await expect(owner.conversation(group.id)).rejects.toMatchObject({
    why: "not-found",
  });
  expect((await owner.exportData()).conversations).toEqual([]);
});

test("admins of a group name other admins, and one always stays", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);
  await expect(
    member.setConversationRole(group.id, member.id, "admin"),
  ).rejects.toMatchObject({ why: "not-allowed" });
  await expect(
    owner.setConversationRole(group.id, owner.id, "member"),
  ).rejects.toMatchObject({ why: "invalid" });

  await owner.setConversationRole(group.id, member.id, "admin");

  expect((await member.conversation(group.id)).myRole).toBe("admin");
  expect(
    (await owner.setConversationRole(group.id, owner.id, "member")).myRole,
  ).toBe("member");
});

test("roles exist only in groups, and only for their members", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const direct = await owner.writeTo(member.id);
  const group = await owner.createGroup("Team", []);

  await expect(
    owner.setConversationRole(direct.id, member.id, "admin"),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(
    owner.setConversationRole(group.id, member.id, "admin"),
  ).rejects.toMatchObject({ why: "not-found" });
  await expect(
    owner.removeFromConversation(direct.id, member.id),
  ).rejects.toMatchObject({ why: "invalid" });
});
