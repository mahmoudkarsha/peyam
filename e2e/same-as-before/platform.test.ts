import { anyId, anyTime, NEW_SETTINGS } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";

const unique = (): string =>
  `${String(Date.now())}-${String(Math.floor(Math.random() * 1e6))}`;

test("the operator sees a new organization, but nothing inside it", async ({
  world,
}) => {
  const { id, name, slug } = await world.organization();
  const operator = await world.operator();
  const customer = {
    id,
    name,
    slug,
    suspended: false,
    settings: NEW_SETTINGS,
    members: 1,
    createdAt: anyTime,
  };

  expect(await operator.customer(id)).toEqual(customer);
  expect((await operator.customers()).find((c) => c.id === id)).toEqual(
    customer,
  );
  await expect(
    operator.customer("000000000000000000000000"),
  ).rejects.toMatchObject({ why: "not-found" });
});

test("a new owner gets an email to set a password, an old one gets the organization", async ({
  world,
}) => {
  const { id, owner } = await world.organization();
  const operator = await world.operator();
  const slug = `second-${unique()}`;

  const second = await operator.createCustomer({
    name: "Second",
    slug,
    ownerEmail: owner.email,
    ownerName: "Ignored",
  });

  expect(second).toMatchObject({ id: anyId, slug, members: 1 });
  expect(
    (await owner.me()).organizations.map((o) => o.organization).toSorted(),
  ).toEqual([id, second.id].toSorted());
  expect((await owner.me()).name).toBe(owner.name);
});

test("an organization needs a short name of its own", async ({ world }) => {
  const { slug } = await world.organization();
  const operator = await world.operator();
  const owner = {
    ownerEmail: `taken-${unique()}@example.test`,
    ownerName: "Somebody",
  };

  // The old version refuses a taken one with a crash (500).
  await expect(
    operator.createCustomer({ name: "Twice", slug, ...owner }),
  ).rejects.toThrow();
  expect(
    (await operator.customers()).filter((c) => c.slug === slug),
  ).toHaveLength(1);
  await expect(
    operator.createCustomer({ name: "Bad", slug: "Not Good", ...owner }),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("the operator renames an organization and changes its upload limit", async ({
  world,
}) => {
  const { id, owner } = await world.organization();
  const operator = await world.operator();

  const changed = await operator.changeCustomer(id, {
    name: "Renamed",
    maxUploadMB: 5,
  });

  expect(changed).toMatchObject({
    name: "Renamed",
    settings: { ...NEW_SETTINGS, maxUploadMB: 5 },
  });
  expect((await owner.me()).current?.organization.name).toBe("Renamed");
  await expect(
    operator.changeCustomer("000000000000000000000000", { name: "No" }),
  ).rejects.toMatchObject({ why: "not-found" });
});

test("a suspended organization can't be used until it is allowed again", async ({
  world,
}) => {
  const { id, owner } = await world.organization();
  const operator = await world.operator();
  const device = await owner.connect();

  expect(await operator.changeCustomer(id, { suspended: true })).toMatchObject({
    suspended: true,
  });

  await device.isCutOff();
  await expect(owner.conversations()).rejects.toMatchObject({
    why: "organization-suspended",
  });
  await expect(owner.connect()).rejects.toMatchObject({
    why: "organization-suspended",
  });
  await operator.changeCustomer(id, { suspended: false });
  expect(await owner.conversations()).toEqual([]);
});

test("nobody but the operator reaches what the operator does", async ({
  world,
}) => {
  const { id, owner } = await world.organization();
  const notMe = world.operatorAs(owner);

  await expect(notMe.customers()).rejects.toMatchObject({ why: "not-allowed" });
  await expect(notMe.customer(id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(
    notMe.changeCustomer(id, { suspended: true }),
  ).rejects.toMatchObject({ why: "not-allowed" });
  await expect(notMe.deleteCustomer(id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(notMe.statistics()).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(notMe.accounts(owner.email)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(notMe.block(owner.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
  const other = {
    name: "Mine",
    slug: `mine-${unique()}`,
    ownerEmail: owner.email,
    ownerName: "Me",
  };
  await expect(notMe.createCustomer(other)).rejects.toMatchObject({
    why: "not-allowed",
  });
});

test("the operator counts organizations, people and messages", async ({
  world,
}) => {
  const operator = await world.operator();
  const before = await operator.statistics();
  const { owner } = await world.organization();
  const device = await owner.connect();
  const member = await world.member(owner);
  await device.send((await owner.writeTo(member.id)).id, { text: "counted" });

  const after = await operator.statistics();

  const counts = [
    after.organizations,
    after.people,
    after.online,
    after.messagesToday,
  ];
  expect(counts.every((n) => Number.isInteger(n))).toBe(true);
  expect(after.organizations).toBeGreaterThan(0);
  expect(after.people).toBeGreaterThanOrEqual(before.people + 2);
  expect(after.online).toBeGreaterThanOrEqual(1);
  expect(after.messagesToday).toBeGreaterThanOrEqual(1);
});

test("the operator finds a person by email, blocks and unblocks them", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const operator = await world.operator();
  const account = {
    email: owner.email,
    name: owner.name,
    operator: false,
    blocked: false,
  };
  expect(await operator.accounts(owner.email)).toEqual([account]);

  await operator.block(owner.id);

  expect(await operator.accounts(owner.email)).toEqual([
    { ...account, blocked: true },
  ]);
  await expect(owner.me()).rejects.toMatchObject({ why: "not-signed-in" });
  await expect(world.signIn(owner)).rejects.toMatchObject({
    why: "not-allowed",
  });
  await operator.unblock(owner.id);
  await world.signIn(owner);
});

test("the operator signs a person out everywhere", async ({ world }) => {
  const { owner } = await world.organization();
  const operator = await world.operator();
  const device = await owner.connect();

  await operator.signOutPerson(owner.id);

  await device.isCutOff();
  await expect(owner.me()).rejects.toMatchObject({ why: "not-signed-in" });
});
