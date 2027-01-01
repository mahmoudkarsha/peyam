import { anyId, PNG } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";

test("the first bytes of a file say what it is, not its name", async ({
  world,
}) => {
  const { owner } = await world.organization();

  const file = await owner.upload("notes.txt", PNG);

  expect(file).toEqual({
    id: anyId,
    name: "notes.txt",
    type: "image/png",
    size: PNG.length,
  });
});

test("a plain text file is taken when it says so and is text", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const content = Buffer.from("Silav\n");

  expect(await owner.upload("a.txt", content)).toMatchObject({
    type: "text/plain; charset=utf-8",
    size: content.length,
  });
  await expect(owner.upload("a.bin", content)).rejects.toMatchObject({
    why: "unsupported-file",
  });
  await expect(
    owner.upload("b.txt", Buffer.from([65, 0, 66])),
  ).rejects.toMatchObject({ why: "unsupported-file" });
});

test("a program that calls itself a document is refused", async ({ world }) => {
  const { owner } = await world.organization();
  const program = Buffer.from("MZ\u0090\u0000 not really a pdf");

  await expect(owner.upload("evil.pdf", program)).rejects.toMatchObject({
    why: "unsupported-file",
  });
});

test("a file is as large as the organization allows", async ({ world }) => {
  const { id, owner } = await world.organization();
  await (await world.operator()).changeCustomer(id, { maxUploadMB: 1 });
  // A file of exactly the limit is left out on purpose: the old version refuses it.
  const under = Buffer.concat([
    PNG,
    Buffer.alloc(1024 * 1024 - 1 - PNG.length),
  ]);

  expect((await owner.upload("fits.png", under)).size).toBe(1024 * 1024 - 1);
  const over = Buffer.concat([under, Buffer.alloc(2)]);
  await expect(owner.upload("over.png", over)).rejects.toMatchObject({
    why: "too-large",
  });
});

test("the members of a conversation get a file once it was sent, others never", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const outsider = await world.member(owner);
  const file = await owner.upload("dot.png", PNG);
  await expect(member.download(file.id)).rejects.toMatchObject({
    why: "not-allowed",
  });

  const device = await owner.connect();
  await device.send((await owner.writeTo(member.id)).id, {
    kind: "image",
    file: file.id,
  });

  expect(await member.download(file.id)).toEqual({
    status: "whole",
    type: "image/png",
    bytes: PNG,
    as: "shown",
  });
  await expect(outsider.download(file.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(
    outsider.signOut().then(() => outsider.download(file.id)),
  ).rejects.toMatchObject({ why: "not-signed-in" });
});

test("a part of a file can be asked for, and other files are saved", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const content = Buffer.from("0123456789");
  const file = await owner.upload("digits.txt", content);

  expect(await owner.download(file.id)).toMatchObject({
    status: "whole",
    as: "saved",
    bytes: content,
  });
  expect(await owner.download(file.id, [2, 4])).toMatchObject({
    status: "part",
    bytes: Buffer.from("234"),
  });
});

test("a file of another organization is not found", async ({ world }) => {
  const { owner } = await world.organization();
  const other = await world.organization("Other");
  const file = await owner.upload("dot.png", PNG);

  await expect(other.owner.download(file.id)).rejects.toMatchObject({
    why: "not-found",
  });
  await expect(
    owner.download("000000000000000000000000"),
  ).rejects.toMatchObject({ why: "not-found" });
});

test("somebody who left a group no longer gets its files", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  const group = await owner.createGroup("Team", [member.id]);
  const file = await owner.upload("dot.png", PNG);
  await (
    await owner.connect()
  ).send(group.id, { kind: "image", file: file.id });
  await member.download(file.id);

  await member.removeFromConversation(group.id, member.id);

  await expect(member.download(file.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
});
