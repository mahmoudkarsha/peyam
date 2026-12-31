import { anyTime } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";

test("colleagues hear when somebody comes and goes", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const watching = await owner.connect();

  const device = await member.connect();

  expect(
    await watching.hears("presence", (p) => p.person === member.id),
  ).toEqual({
    type: "presence",
    person: member.id,
    online: true,
    lastSeen: null,
  });
  await device.disconnect();
  expect(
    await watching.hears("presence", (p) => p.person === member.id),
  ).toEqual({
    type: "presence",
    person: member.id,
    online: false,
    lastSeen: anyTime,
  });
});

test("somebody is online as long as one of their devices is", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const watching = await owner.connect();
  const first = await member.connect();
  const second = await (await world.signIn(member, "phone")).connect();
  watching.forget();

  await first.disconnect();

  await watching.hearsNothing("presence", (p) => p.person === member.id);
  expect(await watching.whoIsOnline([member.id])).toEqual([
    { person: member.id, online: true, lastSeen: null },
  ]);
  await second.disconnect();
  expect(
    await watching.hears("presence", (p) => p.person === member.id),
  ).toMatchObject({ online: false });
  expect(await watching.whoIsOnline([member.id])).toEqual([
    { person: member.id, online: false, lastSeen: anyTime },
  ]);
});

test("nothing is known about people of another organization", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const other = await world.organization("Other");
  const stranger = await other.owner.connect();

  const device = await owner.connect();

  await stranger.hearsNothing("presence", (p) => p.person === owner.id);
  expect(await stranger.whoIsOnline([owner.id])).toEqual([]);
  expect(await device.whoIsOnline([owner.id, other.owner.id])).toEqual([
    { person: owner.id, online: true, lastSeen: null },
  ]);
});

test("a phone connects with its token and writes", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const conversation = await owner.writeTo(member.id);
  const phone = await (await world.signIn(member, "phone")).connect();

  const message = await phone.send(conversation.id, { text: "from the phone" });

  expect(message).toMatchObject({ from: member.id, text: "from the phone" });
});

test("a connection is refused without a session", async ({ world }) => {
  const { owner } = await world.organization();
  await owner.signOut();

  await expect(owner.connect()).rejects.toMatchObject({ why: "not-signed-in" });
});

test("signing out closes the live connection of that device", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const second = await world.signIn(owner);
  const staying = await owner.connect();
  const leaving = await second.connect();

  await second.signOut();

  expect(await leaving.hears("signed-out")).toEqual({
    type: "signed-out",
    why: "revoked",
  });
  await leaving.isCutOff();
  await expect(staying.whoIsOnline([owner.id])).resolves.toHaveLength(1);
});

test("after connecting again, a device asks for what changed meanwhile", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const conversation = await owner.writeTo(member.id);
  const writer = await owner.connect();
  const before = await writer.send(conversation.id, { text: "before" });

  const missed = await writer.send(conversation.id, { text: "missed" });
  const device = await member.connect();

  await device.hearsNothing("message");
  const changed = await member.messages(conversation.id, {
    changedSince: before.changedAt,
  });
  expect(changed).toEqual([missed]);
});
