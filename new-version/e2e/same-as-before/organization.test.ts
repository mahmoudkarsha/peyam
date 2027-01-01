import { anyId, anyTime, NEW_SETTINGS, PNG } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";

test("a member finds a colleague by handle, whatever the case, without the email", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const handle = member.email.split("@")[0] ?? "";

  expect(await owner.findByHandle(` ${handle.toUpperCase()} `)).toEqual({
    person: member.id,
    name: member.name,
    picture: null,
    handle,
    bio: null,
    role: "member",
  });
  await expect(owner.findByHandle("nobody-here")).rejects.toMatchObject({
    why: "not-found",
  });
});

test("handles and profiles of another organization are not found", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const other = await world.organization("Other");

  await expect(
    other.owner.findByHandle(member.email.split("@")[0] ?? ""),
  ).rejects.toMatchObject({ why: "not-found" });
  expect(await other.owner.profilesOf([member.id, owner.id])).toEqual([]);
  expect(
    (await owner.profilesOf([member.id, other.owner.id])).map((p) => p.person),
  ).toEqual([member.id]);
});

test("only admins see the list of members with their state", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");

  const list = await admin.members();

  expect(list).toHaveLength(3);
  expect(list.find((m) => m.person === member.id)).toEqual({
    person: member.id,
    name: member.name,
    email: member.email,
    picture: null,
    handle: member.email.split("@")[0],
    bio: null,
    role: "member",
    online: false,
    lastSeen: null,
    canCreateGroups: false,
  });
  await expect(member.members()).rejects.toMatchObject({ why: "not-allowed" });
});

test("an admin changes a handle and who may create groups", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const other = await world.member(owner);

  const changed = await owner.changeMember(member.id, {
    handle: "Berfin",
    canCreateGroups: true,
  });

  expect(changed).toMatchObject({ person: member.id, handle: "Berfin" });
  expect((await member.me()).current?.may).toEqual({
    administer: false,
    own: false,
    createGroups: true,
  });
  await expect(
    owner.changeMember(other.id, { handle: "berfin" }),
  ).rejects.toMatchObject({ why: "taken" });
  await expect(
    owner.changeMember(other.id, { handle: "no spaces" }),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(
    member.changeMember(other.id, { handle: "mine" }),
  ).rejects.toMatchObject({ why: "not-allowed" });
});

test("the owner changes a role, and an admin can't make an owner", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");

  expect(await owner.changeMember(member.id, { role: "admin" })).toMatchObject({
    role: "admin",
  });

  // The old version refuses this with a crash (500), so no reason is asked for, only that nothing changes.
  await expect(
    admin.changeMember(member.id, { role: "owner" }),
  ).rejects.toThrow();
  expect((await member.me()).current?.role).toBe("admin");
  await expect(
    owner.changeMember("000000000000000000000000", { role: "admin" }),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("a removed member loses their connection and leaves every group", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);
  const direct = await owner.writeTo(member.id);
  const device = await member.connect();

  await owner.removeMember(member.id);

  await device.isCutOff();
  await expect(member.conversations()).rejects.toMatchObject({
    why: "not-a-member",
  });
  expect(
    (await owner.conversation(group.id)).people.map((p) => p.person),
  ).toEqual([owner.id]);
  expect((await owner.conversation(direct.id)).peopleCount).toBe(2);
});

test("removing is for admins, and nobody removes themselves or an owner from below", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");

  await expect(member.removeMember(admin.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(owner.removeMember(owner.id)).rejects.toMatchObject({
    why: "invalid",
  });
  // The old version refuses this with a crash (500).
  await expect(admin.removeMember(owner.id)).rejects.toThrow();
  expect((await owner.me()).current?.role).toBe("owner");
  await admin.removeMember(member.id);
});

test("a member leaves after confirming, the only owner can't", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);

  await expect(member.leave(false)).rejects.toMatchObject({ why: "invalid" });
  await member.leave();

  expect((await member.me()).organizations).toEqual([]);
  expect((await owner.conversation(group.id)).peopleCount).toBe(1);
  // The old version refuses this with a crash (500).
  await expect(owner.leave()).rejects.toThrow();
  expect((await owner.me()).organizations).toHaveLength(1);
});

test("an admin signs a member out of every device", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const phone = await world.signIn(member, "phone");
  const device = await member.connect();

  expect(await owner.signOutMember(member.id)).toBe(2);

  expect(await device.hears("signed-out")).toEqual({
    type: "signed-out",
    why: "by-admin",
  });
  await expect(phone.me()).rejects.toMatchObject({ why: "not-signed-in" });
  await expect(phone.signOutMember(owner.id)).rejects.toMatchObject({
    why: "not-signed-in",
  });
});

test("signing everybody out keeps the one who does it", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");
  await expect(member.signOutEverybody()).rejects.toMatchObject({
    why: "not-allowed",
  });

  expect(await admin.signOutEverybody()).toBe(2);

  await expect(owner.me()).rejects.toMatchObject({ why: "not-signed-in" });
  await expect(member.me()).rejects.toMatchObject({ why: "not-signed-in" });
  expect((await admin.me()).person).toBe(admin.id);
});

test("every member reads the settings, only the owner changes them", async ({
  world,
}) => {
  const { id, owner } = await world.organization();
  const admin = await world.member(owner, "admin");
  const device = await admin.connect();
  expect(await admin.settings()).toEqual(NEW_SETTINGS);
  await expect(admin.changeSettings({ calls: false })).rejects.toMatchObject({
    why: "not-allowed",
  });

  const changed = await owner.changeSettings({
    calls: false,
    maxCallPeople: 2,
  });

  expect(changed).toEqual({ ...NEW_SETTINGS, calls: false, maxCallPeople: 2 });
  expect(await device.hears("settings-changed")).toEqual({
    type: "settings-changed",
    organization: id,
  });
});

test("settings stay inside their limits and inside their organization", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const other = await world.organization("Other");

  await expect(
    owner.changeSettings({ maxCallPeople: 1 }),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(
    owner.changeSettings({ maxCallPeople: 201 }),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(owner.changeSettings({ maxUploadMB: 0 })).rejects.toMatchObject({
    why: "invalid",
  });
  await owner.changeSettings({ video: false });

  expect(await other.owner.settings()).toEqual(NEW_SETTINGS);
});

test("with one device only, a new sign-in signs the other device out", async ({
  world,
}) => {
  const { owner } = await world.organization();
  await owner.changeSettings({ oneDeviceOnly: true });
  const device = await owner.connect();

  const second = await world.signIn(owner, "phone");

  expect(await device.hears("signed-out")).toEqual({
    type: "signed-out",
    why: "one-device",
  });
  await expect(owner.me()).rejects.toMatchObject({ why: "not-signed-in" });
  expect((await second.me()).person).toBe(owner.id);
});

test("a picture is shown to colleagues only, until it is removed", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const other = await world.organization("Other");
  const file = await member.upload("me.png", PNG, "picture");

  expect(file).toEqual({
    id: anyId,
    name: "me.png",
    type: "image/png",
    size: PNG.length,
  });
  expect(await member.setPicture(file.id)).toContain(member.id);
  expect((await owner.pictureOf(member.id)).bytes).toEqual(PNG);
  await expect(other.owner.pictureOf(member.id)).rejects.toMatchObject({
    why: "not-found",
  });
  await member.removePicture();
  await expect(owner.pictureOf(member.id)).rejects.toMatchObject({
    why: "not-found",
  });
});

test("a picture must be one's own image of at most 5 MB", async ({ world }) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const own = await owner.upload("me.png", PNG, "picture");

  await expect(
    member.upload("me.pdf", Buffer.from("%PDF-1.7\n"), "picture"),
  ).rejects.toMatchObject({ why: "not-an-image" });
  await expect(member.setPicture(own.id)).rejects.toMatchObject({
    why: "invalid",
  });
  const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
  await expect(member.upload("big.png", big, "picture")).rejects.toMatchObject({
    why: "too-large",
  });
});

test("the time of the last sign of life is kept in the list of members", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const device = await member.connect();
  expect(
    (await owner.members()).find((m) => m.person === member.id),
  ).toMatchObject({ online: true, lastSeen: null });

  await device.disconnect();

  await expect
    .poll(async () =>
      (await owner.members()).find((m) => m.person === member.id),
    )
    .toMatchObject({
      online: false,
      lastSeen: anyTime,
    });
});
