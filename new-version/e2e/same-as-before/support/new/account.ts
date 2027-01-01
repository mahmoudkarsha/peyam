// What a signed-in person of the new version does with accounts, members and the organization.
import { setTimeout as sleep } from "node:timers/promises";
import { Refused } from "../world.ts";
import type * as W from "../world.ts";
import type { Session } from "./http.ts";
import { idOf } from "./refusals.ts";
import * as shape from "./shapes.ts";

/** What the new version says about an account. The rest of `W.Me` comes from three more answers. */
interface NewMe {
  user: { id: string; email: string; name: string; locale: W.Language };
  organizations: {
    id: string;
    name: string;
    slug: string;
    role: "OWNER" | "ADMIN" | "MEMBER";
  }[];
  activeOrganizationId?: string;
  createsGroups?: boolean;
  superAdmin: boolean;
}

type Notice = Parameters<typeof shape.notice>[0];

/** What each role may do in the organization (`contract-rules.md`, "Who may"). The old version said it with yes and no. */
const MAY = {
  OWNER: { administer: true, own: true },
  ADMIN: { administer: true, own: false },
  MEMBER: { administer: false, own: false },
} as const;

/** Everything about oneself, put together from four answers. */
export async function me(session: Session): Promise<W.Me> {
  const said = await session.call<NewMe>("GET", "/v1/me");
  const { user, organizations } = said;
  const current = await currentOf(session, said);
  return {
    person: user.id,
    name: user.name,
    email: user.email,
    picture: current?.profile.picture ?? null,
    language: user.locale,
    operator: said.superAdmin,
    organizations: organizations.map(({ id, name, role }) => ({
      organization: id,
      name,
      role: shape.lower(role),
    })),
    current,
  };
}

async function currentOf(
  session: Session,
  { user, organizations, activeOrganizationId, createsGroups }: NewMe,
): Promise<W.Me["current"]> {
  const own = organizations.find(({ id }) => id === activeOrganizationId);
  if (own === undefined) return null;
  const [settings, notice, profile] = await Promise.all([
    session.call<shape.NewSettings>("GET", "/v1/organization-settings"),
    session.call<Notice>("GET", "/v1/recording-notice"),
    session.call<shape.NewProfile>("GET", "/v1/me/member-profile"),
  ]);
  return {
    organization: { id: own.id, name: own.name, slug: own.slug },
    role: shape.lower(own.role),
    settings: shape.settings(settings),
    profile: shape.profile({ ...profile, email: user.email }),
    may: { ...MAY[own.role], createGroups: createsGroups ?? shape.notSaid },
    recordingNotice: shape.notice(notice),
  };
}

/**
 * Signs in, and enters the first organization, as the apps do (`docs/architecture.md`, "Logging in"). The old server
 * entered it by itself.
 */
export async function signIn(
  session: Session,
  email: string,
  password: string,
): Promise<void> {
  await session.call("POST", "/api/auth/sign-in/email", { email, password });
  const { organizations } = await session.call<NewMe>("GET", "/v1/me");
  const [first] = organizations;
  if (first !== undefined)
    await session.call("POST", "/api/auth/organization/set-active", {
      organizationId: first.id,
    });
}

/** What one does with the own account. */
export function accountOf(session: Session) {
  return {
    me: () => me(session),
    signOut: async () => {
      await session.call("POST", "/api/auth/sign-out", {});
    },
    setLanguage: async (locale: W.Language) => {
      await session.call("PATCH", "/v1/me", { locale });
    },
    rename: async (name: string) => {
      await session.call("PATCH", "/v1/me", { name });
    },
    switchTo: async (organizationId: string) => {
      await session.call("POST", "/api/auth/organization/set-active", {
        organizationId,
      });
    },
    leave: async (confirmed = true) => {
      // The apps ask. Without a confirmation they send nothing.
      if (!confirmed)
        throw new Error("the new version has no question before leaving");
      const { activeOrganizationId = "" } = await session.call<NewMe>(
        "GET",
        "/v1/me",
      );
      await session.call(
        "POST",
        `/v1/organizations/${activeOrganizationId}/leave`,
      );
    },
    readRecordingNotice: async (changedAt: string) =>
      shape.notice(
        await session.call<Notice>("POST", "/v1/recording-notice/confirm", {
          changedAt,
        }),
      ),
    ...ownProfileOf(session),
    ...invitationsOf(session),
  };
}

function ownProfileOf(session: Session) {
  const profile = async (change: object) =>
    shape.profile(
      await session.call<shape.NewProfile>(
        "PATCH",
        "/v1/me/member-profile",
        change,
      ),
    );
  return {
    describeMyself: (bio: string) => profile({ bio }),
    setPicture: async (fileId: string) =>
      (await profile({ pictureFileId: fileId })).picture ?? shape.notSaid,
    removePicture: async () => {
      await profile({ pictureFileId: null });
    },
  };
}

const STATES = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  REVOKED: "cancelled",
} as const;

/** Renames the state of an invitation. */
export function state(from: string): W.Invitation["state"] {
  if (!(from in STATES))
    throw new Error(`a state without a word of the tests: ${from}`);
  return STATES[from as keyof typeof STATES];
}

function invitationsOf(session: Session) {
  const at = "/v1/organization-invitations";
  return {
    invite: async (email: string, role: W.Role = "member") => {
      const body = { email, role: role.toUpperCase(), locale: "ku" };
      await session.call("POST", at, body);
    },
    invitations: async () => {
      type Sent = {
        id: string;
        email: string;
        role: "ADMIN" | "MEMBER";
        status: string;
      };
      const list = await session.all<Sent>(at);
      return list.map((i) => ({
        id: i.id,
        email: i.email,
        role: shape.lower(i.role),
        state: state(i.status),
      }));
    },
    cancelInvitation: async (id: string) => {
      await session.call("POST", `${at}/${id}/revoke`);
    },
    accept: async (token: string) => {
      await session.call("POST", `${at}/accept`, { token });
    },
  };
}

/** What one does with the organization and its members. */
export const membersOf = (session: Session) => ({
  ...colleaguesOf(session),
  ...managementOf(session),
  ...dataOf(session),
});

/** People by their IDs. Who isn't there is left out. */
export const profilesOf = (session: Session, people: string[]) =>
  session.all<shape.NewProfile>(
    `/v1/member-profiles?${people.map((id) => `userId=${id}`).join("&")}`,
  );

function colleaguesOf(session: Session) {
  return {
    findByHandle: async (handle: string) => {
      const [found] = await session.all<shape.NewProfile>(
        `/v1/member-profiles?handle=${encodeURIComponent(handle)}`,
      );
      return shape.profile(found ?? nobody());
    },
    profilesOf: async (people: string[]) =>
      (await profilesOf(session, people)).map(shape.profile),
    members: async () =>
      (await session.all<shape.NewProfile>("/v1/members")).map((member) => ({
        ...shape.profile(member),
        online: member.online,
        lastSeen: member.lastSeenAt ?? null,
        canCreateGroups: member.createsGroups ?? shape.notSaid,
      })),
    changeMember: async (
      person: string,
      change: { handle?: string; role?: W.Role; canCreateGroups?: boolean },
    ) => {
      const { role, canCreateGroups, ...rest } = change;
      return shape.profile(
        await session.call<shape.NewProfile>(
          "PATCH",
          `/v1/members/${idOf(person)}`,
          {
            ...rest,
            ...(role === undefined ? {} : { role: role.toUpperCase() }),
            ...(canCreateGroups === undefined
              ? {}
              : { createsGroups: canCreateGroups }),
          },
        ),
      );
    },
  };
}

/** An empty list is how the new version says that nobody was found. */
function nobody(): never {
  throw new Refused("not-found", "200 an empty list");
}

/** How long a job may take to take somebody out of their groups. */
const PATIENCE = 10_000;

/**
 * The access of somebody who is removed ends with the request. The lists of their groups follow by a job, so this waits for it, and fails
 * when they are still there after {@link PATIENCE}.
 */
async function outOfGroups(session: Session, person: string): Promise<void> {
  const deadline = Date.now() + PATIENCE;
  while (await isInGroup(session, person)) {
    if (Date.now() > deadline)
      throw new Error("the removed member is still in a group");
    await sleep(100);
  }
}

async function isInGroup(session: Session, person: string): Promise<boolean> {
  const all = await session.all<shape.NewConversation>("/v1/conversations");
  const people = await Promise.all(
    all
      .filter(({ type }) => type !== "DIRECT")
      .map(({ id }) =>
        session.all<shape.NewConversationMember>(
          `/v1/conversations/${id}/members`,
        ),
      ),
  );
  return people.flat().some(({ userId }) => userId === person);
}

function managementOf(session: Session) {
  return {
    removeMember: async (person: string) => {
      await session.call("DELETE", `/v1/members/${person}`);
      await outOfGroups(session, person);
    },
    signOutMember: async (person: string): Promise<number> => {
      await session.call("DELETE", `/v1/members/${person}/sessions`);
      return shape.notSaid;
    },
    signOutEverybody: async (): Promise<number> => {
      await session.call("DELETE", "/v1/member-sessions");
      return shape.notSaid;
    },
    settings: async () =>
      shape.settings(
        await session.call<shape.NewSettings>(
          "GET",
          "/v1/organization-settings",
        ),
      ),
    changeSettings: async (change: Partial<W.Settings>) =>
      shape.settings(
        await session.call<shape.NewSettings>(
          "PATCH",
          "/v1/organization-settings",
          shape.newSettings(change),
        ),
      ),
  };
}

function dataOf(session: Session) {
  return {
    statistics: async () => {
      type Overview = {
        memberCount: number;
        onlineMemberCount: number;
        conversationCount: number;
        messageCountLastDay: number;
      };
      const said = await session.call<Overview>(
        "GET",
        "/v1/organization-overview",
      );
      return {
        members: said.memberCount,
        online: said.onlineMemberCount,
        conversations: said.conversationCount,
        messagesToday: said.messageCountLastDay,
      };
    },
    exportData: async () =>
      exported(await session.call<unknown>("GET", "/v1/organization-export")),
  };
}

interface Line {
  kind: "ORGANIZATION" | "MEMBER" | "CONVERSATION" | "MESSAGE" | "END";
  organization?: { id: string; name: string };
  member?: shape.NewProfile;
  conversation?: Pick<shape.NewConversation, "id" | "type" | "name">;
  message?: shape.NewMessage;
}

/** One JSON record on each line, and `END` when it is complete. */
function exported(text: unknown): W.Export {
  const lines = (typeof text === "string" ? text : JSON.stringify(text))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Line);
  if (lines.at(-1)?.kind !== "END") throw new Error("the export has no end");
  const [organization] = lines.flatMap((line) => line.organization ?? []);
  return {
    organization: organization
      ? { id: organization.id, name: organization.name }
      : shape.notSaid,
    people: lines
      .flatMap((line) => line.member ?? [])
      .map((member) => ({
        person: member.userId,
        name: member.name,
        email: member.email ?? shape.notSaid,
        role: shape.lower(member.role),
      })),
    conversations: lines
      .flatMap((line) => line.conversation ?? [])
      .map(({ id, type, name }) => ({
        id,
        kind: shape.lower(type),
        name: name ?? null,
      })),
    messages: lines
      .flatMap((line) => line.message ?? [])
      .map(shape.message)
      .map(({ conversation, number, from, kind, text: words }) => ({
        conversation,
        number,
        from,
        kind,
        text: words,
      })),
  };
}
