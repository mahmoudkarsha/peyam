import { anyId, anyTime, NEW_SETTINGS } from "./support/expected.ts";
import { expect, test } from "./support/fixtures.ts";

const NEW_PASSWORD = "another-Passw0rd!";

test("the owner of a new organization knows everything about themselves", async ({
  world,
}) => {
  const { id, name, slug, owner } = await world.organization();
  const handle = owner.email.split("@")[0]?.slice(0, 24) ?? "";

  expect(await owner.me()).toEqual({
    person: owner.id,
    name: owner.name,
    email: owner.email,
    picture: null,
    language: "ku",
    operator: false,
    organizations: [{ organization: id, name, role: "owner" }],
    current: {
      organization: { id, name, slug },
      role: "owner",
      settings: NEW_SETTINGS,
      profile: {
        person: owner.id,
        name: owner.name,
        email: owner.email,
        picture: null,
        handle,
        bio: null,
        role: "owner",
      },
      may: { administer: true, own: true, createGroups: true },
      recordingNotice: null,
    },
  });
});

test("the operator is no member of an organization", async ({ world }) => {
  const operator = await world.operator();

  expect(await operator.me()).toMatchObject({
    operator: true,
    organizations: [],
    current: null,
  });
});

test("nobody gets anything without signing in", async ({ world }) => {
  await expect(world.stranger().me()).rejects.toMatchObject({
    why: "not-signed-in",
  });
  await expect(world.stranger().connect()).rejects.toMatchObject({
    why: "not-signed-in",
  });
});

test("nobody can make an account for themselves", async ({ world }) => {
  const email = `somebody-${String(Date.now())}@example.test`;

  await expect(
    world.stranger().signUp(email, NEW_PASSWORD),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(
    world.stranger().signIn(email, NEW_PASSWORD),
  ).rejects.toMatchObject({ why: "not-signed-in" });
});

test("a wrong password doesn't sign anybody in", async ({ world }) => {
  const { owner } = await world.organization();

  await expect(
    world.stranger().signIn(owner.email, "wrong-password"),
  ).rejects.toMatchObject({ why: "not-signed-in" });
});

test("signing out ends the session of this device only", async ({ world }) => {
  const { owner } = await world.organization();
  const second = await world.signIn(owner);

  await second.signOut();

  await expect(second.me()).rejects.toMatchObject({ why: "not-signed-in" });
  expect((await owner.me()).person).toBe(owner.id);
});

test("a new password by email signs out every device", async ({ world }) => {
  const { owner } = await world.organization();
  const stranger = world.stranger();
  const since = Date.now();

  await stranger.askForNewPassword(owner.email);
  const { link } = await world.email(owner.email, { link: "password", since });
  await stranger.choosePassword(link, NEW_PASSWORD);

  await expect(owner.me()).rejects.toMatchObject({ why: "not-signed-in" });
  await expect(
    stranger.signIn(owner.email, owner.password),
  ).rejects.toMatchObject({ why: "not-signed-in" });
  await world.signIn({ ...owner, password: NEW_PASSWORD });
});

test("a password link that isn't real, or a short password, is refused", async ({
  world,
}) => {
  const stranger = world.stranger();

  await expect(
    stranger.choosePassword("not-a-real-secret", NEW_PASSWORD),
  ).rejects.toMatchObject({ why: "invalid" });
  await expect(
    stranger.choosePassword("not-a-real-secret", "short"),
  ).rejects.toMatchObject({ why: "invalid" });
});

test("asking for a new password doesn't say whether the account exists", async ({
  world,
}) => {
  await expect(
    world.stranger().askForNewPassword("nobody@example.test"),
  ).resolves.toBeUndefined();
});

test("an invited person sees the invitation before joining", async ({
  world,
}) => {
  const { name, owner } = await world.organization();
  const email = `invited-${String(Date.now())}@example.test`;

  await owner.invite(email);
  const mail = await world.email(email, { link: "invitation" });

  expect(mail.subject).toContain(name);
  expect(await world.stranger().lookAtInvitation(mail.link)).toEqual({
    id: anyId,
    email,
    organizationName: name,
    role: "member",
    state: "pending",
    expiresAt: anyTime,
    hasAccount: false,
  });
});

test("registering through an invitation joins the organization, once", async ({
  world,
}) => {
  const { id, owner } = await world.organization();
  const email = `joins-${String(Date.now())}@example.test`;
  await owner.invite(email);
  const { link } = await world.email(email, { link: "invitation" });

  await world.stranger().register(link, "New Person", NEW_PASSWORD);

  const joined = await world.signIn({
    ...owner,
    email,
    password: NEW_PASSWORD,
  });
  expect((await joined.me()).current).toMatchObject({
    organization: { id },
    role: "member",
  });
  await expect(
    world.stranger().register(link, "Again", NEW_PASSWORD),
  ).rejects.toMatchObject({ why: "not-found" });
});

test("an invitation that was cancelled can't be used", async ({ world }) => {
  const { owner } = await world.organization();
  const email = `cancelled-${String(Date.now())}@example.test`;
  await owner.invite(email);
  const { link } = await world.email(email, { link: "invitation" });
  const [sent] = await owner.invitations();

  await owner.cancelInvitation(sent?.id ?? "");

  expect(await owner.invitations()).toEqual([
    { id: sent?.id, email, role: "member", state: "cancelled" },
  ]);
  await expect(world.stranger().lookAtInvitation(link)).rejects.toMatchObject({
    why: "no-longer-valid",
  });
  await expect(
    world.stranger().register(link, "Late", NEW_PASSWORD),
  ).rejects.toMatchObject({ why: "no-longer-valid" });
});

test("inviting again replaces the first invitation", async ({ world }) => {
  const { owner } = await world.organization();
  const email = `twice-${String(Date.now())}@example.test`;
  await owner.invite(email);
  const first = await world.email(email, { link: "invitation" });

  await owner.invite(email);

  await expect(
    world.stranger().lookAtInvitation(first.link),
  ).rejects.toMatchObject({ why: "no-longer-valid" });
  expect((await owner.invitations()).map((i) => i.state).toSorted()).toEqual([
    "cancelled",
    "pending",
  ]);
});

test("a link that isn't an invitation is not found", async ({ world }) => {
  await expect(
    world.stranger().lookAtInvitation("no-such-invitation"),
  ).rejects.toMatchObject({ why: "not-found" });
});

test("a plain member can't invite, see or cancel invitations", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);
  await owner.invite("pending@example.test");
  const [pending] = (await owner.invitations()).filter(
    (i) => i.state === "pending",
  );

  await expect(member.invite("friend@example.test")).rejects.toMatchObject({
    why: "not-allowed",
  });
  await expect(
    member.cancelInvitation(pending?.id ?? ""),
  ).rejects.toMatchObject({ why: "not-allowed" });
});

test("an admin invites members, but no owners", async ({ world }) => {
  const { owner } = await world.organization();
  const admin = await world.member(owner, "admin");

  await admin.invite("by-admin@example.test");

  await expect(
    admin.invite("owner-by-admin@example.test", "owner"),
  ).rejects.toMatchObject({ why: "not-allowed" });
  await expect(admin.invite(owner.email)).rejects.toMatchObject({
    why: "invalid",
  });
});

test("somebody with an account joins a second organization and switches between them", async ({
  world,
}) => {
  const first = await world.organization("First");
  const second = await world.organization("Second");
  const person = await world.member(first.owner);
  const since = Date.now();
  await second.owner.invite(person.email);
  const { link } = await world.email(person.email, {
    link: "invitation",
    since,
  });

  expect(await world.stranger().lookAtInvitation(link)).toMatchObject({
    hasAccount: true,
  });
  await person.accept(link);

  expect(
    (await person.me()).organizations.map((o) => o.organization).toSorted(),
  ).toEqual([first.id, second.id].toSorted());
  expect((await person.me()).current?.organization.id).toBe(second.id);
  await person.switchTo(first.id);
  expect((await person.me()).current?.organization.id).toBe(first.id);
});

test("an account that exists can't be registered again, and another one can't accept for it", async ({
  world,
}) => {
  const first = await world.organization("First");
  const second = await world.organization("Second");
  const person = await world.member(first.owner);
  const since = Date.now();
  await second.owner.invite(person.email);
  const { link } = await world.email(person.email, {
    link: "invitation",
    since,
  });

  await expect(
    world.stranger().register(link, "Again", NEW_PASSWORD),
  ).rejects.toMatchObject({ why: "account-exists" });
  await expect(first.owner.accept(link)).rejects.toMatchObject({
    why: "other-email",
  });
  await expect(person.switchTo(second.id)).rejects.toMatchObject({
    why: "not-allowed",
  });
});

test("somebody changes their name, language and description", async ({
  world,
}) => {
  const { owner } = await world.organization();
  const member = await world.member(owner);

  await member.rename("Azad Test");
  await member.setLanguage("tr");
  const profile = await member.describeMyself("Works on the second floor");

  expect(await member.me()).toMatchObject({
    name: "Azad Test",
    language: "tr",
  });
  expect(profile).toMatchObject({
    person: member.id,
    name: "Azad Test",
    bio: "Works on the second floor",
  });
  expect((await member.describeMyself("")).bio).toBeNull();
  await expect(member.describeMyself("x".repeat(281))).rejects.toMatchObject({
    why: "invalid",
  });
});
