import { PNG } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";
import type { World } from "./support/world.ts";

/** An organization with a member, a message, a deleted message and a file. */
async function used(world: World) {
  const { id, name, owner } = await world.organization();
  const member = await world.member(owner);
  const conversation = (await owner.writeTo(member.id)).id;
  const device = await owner.connect();
  await device.send(conversation, { text: "kept" });
  await device.delete((await device.send(conversation, { text: "secret" })).id);
  return { id, name, owner, member, conversation, device };
}

test("the owner exports the data of the organization", async ({ world }) => {
  const { id, name, owner, member, conversation } = await used(world);

  const data = await owner.exportData();

  const message = { conversation, from: owner.id, kind: "text" };
  expect({
    ...data,
    people: data.people.toSorted((a, b) => a.role.localeCompare(b.role)),
  }).toEqual({
    organization: { id, name },
    people: [
      {
        person: member.id,
        name: member.name,
        email: member.email,
        role: "member",
      },
      { person: owner.id, name: owner.name, email: owner.email, role: "owner" },
    ],
    conversations: [{ id: conversation, kind: "direct", name: null }],
    messages: [
      { ...message, number: 1, text: "kept" },
      { ...message, number: 2, text: null },
    ],
  });
});

test("only the owner exports, and only their own organization", async ({
  world,
}) => {
  const { owner, member } = await used(world);
  const admin = await world.member(owner, "admin");
  const other = await world.organization("Other");

  await expect(member.exportData()).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(admin.exportData()).rejects.toMatchObject({
    why: "not-allowed",
  });
  const theirs = await other.owner.exportData();
  expect(theirs.people.map((p) => p.person)).toEqual([other.owner.id]);
  expect(theirs.messages).toEqual([]);
});

test("admins see how much the organization is used", async ({ world }) => {
  const { owner, member } = await used(world);

  const statistics = await owner.statistics();

  expect(statistics).toEqual({
    members: 2,
    online: 1,
    conversations: 1,
    messagesToday: 2,
  });
  await expect(member.statistics()).rejects.toMatchObject({
    why: "not-allowed",
  });
});

test("a deleted organization is closed at once and its people are cut off", async ({
  world,
}) => {
  const { id, owner, member, device } = await used(world);
  const operator = await world.operator();

  await operator.deleteCustomer(id);

  await device.isCutOff();
  await expect(operator.customer(id)).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(operator.deleteCustomer(id)).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(member.conversations()).rejects.toMatchObject({
    why: "not-a-member",
  });
  expect((await owner.me()).organizations).toEqual([]);
});

test("deleting an organization leaves the others as they are", async ({
  world,
}) => {
  const { id, owner } = await used(world);
  const other = await world.organization("Other");
  const file = await other.owner.upload("dot.png", PNG);

  await (await world.operator()).deleteCustomer(id);

  expect((await other.owner.download(file.id)).bytes).toEqual(PNG);
  expect((await other.owner.me()).organizations).toHaveLength(1);
  await expect(owner.download(file.id)).rejects.toMatchObject({
    why: "not-a-member",
  });
});
