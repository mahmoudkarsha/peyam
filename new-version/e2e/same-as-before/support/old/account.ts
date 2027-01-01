// What a signed-in person of the old version does with accounts, members and the organization.
import type * as W from "../world.ts";
import type { Session } from "./http.ts";
import * as shape from "./shapes.ts";

/** What the old version says about the signed-in person. */
export interface OldMe {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    locale: W.Language;
    isPlatformAdmin: boolean;
  };
  memberships: { orgId: string; name: string; role: W.Role }[];
  active: {
    org: { id: string; name: string; slug: string };
    role: W.Role;
    settings: shape.OldSettings & { suspended?: boolean };
    profile: shape.OldProfile;
    permissions: {
      isOrgAdmin: boolean;
      isOwner: boolean;
      canCreateGroups: boolean;
    };
    recordingNotice: { recordCalls: boolean; changedAt: string } | null;
  } | null;
}

/** Renames that answer. */
export function me(old: OldMe): W.Me {
  const { user, active } = old;
  return {
    person: user.id,
    name: user.name,
    email: user.email,
    picture: user.image,
    language: user.locale,
    operator: user.isPlatformAdmin,
    organizations: old.memberships.map((m) => ({
      organization: m.orgId,
      name: m.name,
      role: m.role,
    })),
    current: active === null ? null : current(active),
  };
}

function current(
  active: NonNullable<OldMe["active"]>,
): NonNullable<W.Me["current"]> {
  const { org, role, permissions, recordingNotice } = active;
  // The old version also says `suspended` here; a suspended organization can't be used at all.
  const { suspended: _, ...rest } = active.settings;
  return {
    organization: { id: org.id, name: org.name, slug: org.slug },
    role,
    settings: shape.settings(rest),
    profile: shape.profile(active.profile),
    may: {
      administer: permissions.isOrgAdmin,
      own: permissions.isOwner,
      createGroups: permissions.canCreateGroups,
    },
    recordingNotice: notice(recordingNotice),
  };
}

function notice(
  old: { recordCalls: boolean; changedAt: string } | null,
): W.RecordingNotice | null {
  return old === null
    ? null
    : { recording: old.recordCalls, changedAt: old.changedAt };
}

const state = (old: string): W.SentInvitation["state"] =>
  old === "canceled" ? "cancelled" : (old as "pending");

/** What one does with the own account. */
export function accountOf(session: Session) {
  const get = <T>(path: string) => session.call<T>("GET", path);
  const post = <T>(path: string, body: unknown = {}) =>
    session.call<T>("POST", path, body);
  return {
    me: async () => me(await get<OldMe>("/api/me")),
    signOut: async () => {
      await post("/api/auth/sign-out");
    },
    setLanguage: async (locale: W.Language) => {
      await post("/api/auth/update-user", { locale });
    },
    rename: async (name: string) => {
      await session.call("PATCH", "/api/me/profile", { name });
    },
    describeMyself: async (bio: string) =>
      shape.profile(
        await session.call<shape.OldProfile>("PATCH", "/api/me/profile", {
          bio,
        }),
      ),
    setPicture: async (fileId: string) =>
      (
        await session.call<{ image: string }>("PUT", "/api/me/avatar", {
          fileId,
        })
      ).image,
    removePicture: async () => {
      await session.call("DELETE", "/api/me/avatar");
    },
    switchTo: async (organizationId: string) => {
      await post("/api/auth/organization/set-active", { organizationId });
    },
    leave: async (confirmed = true) => {
      await post(`/api/org/leave${confirmed ? "?confirm=yes" : ""}`);
    },
    readRecordingNotice: async (changedAt: string) => {
      type Answer = {
        recordingNotice: { recordCalls: boolean; changedAt: string } | null;
      };
      return notice(
        (await post<Answer>("/api/me/recording-notice/ack", { changedAt }))
          .recordingNotice,
      );
    },
    ...invitationsOf(session),
  };
}

function invitationsOf(session: Session) {
  return {
    invite: async (email: string, role: W.Role = "member") => {
      await session.call("POST", "/api/auth/organization/invite-member", {
        email,
        role,
      });
    },
    invitations: async () => {
      type Old = { id: string; email: string; role: W.Role; status: string };
      const list = await session.call<Old[]>(
        "GET",
        "/api/auth/organization/list-invitations",
      );
      return list.map((i) => ({
        id: i.id,
        email: i.email,
        role: i.role,
        state: state(i.status),
      }));
    },
    cancelInvitation: async (invitationId: string) => {
      await session.call("POST", "/api/auth/organization/cancel-invitation", {
        invitationId,
      });
    },
    accept: async (link: string) => {
      await session.call("POST", `/api/invitations/${link}/accept`, {});
    },
  };
}

/** What one does with the organization and its members. */
export const membersOf = (session: Session) => ({
  ...colleaguesOf(session),
  ...managementOf(session),
});

function colleaguesOf(session: Session) {
  const get = <T>(path: string) => session.call<T>("GET", path);
  return {
    findByHandle: async (handle: string) =>
      shape.profile(
        await get<shape.OldProfile>(
          `/api/contacts/verify?handle=${encodeURIComponent(handle)}`,
        ),
      ),
    profilesOf: async (people: string[]) =>
      (
        await get<shape.OldProfile[]>(
          `/api/members/lookup?ids=${people.join(",")}`,
        )
      ).map(shape.profile),
    members: async () => {
      type Old = shape.OldProfile & {
        online: boolean;
        lastSeen: string | null;
        canCreateGroups: boolean;
      };
      return (await get<Old[]>("/api/members")).map((old) => {
        const { online, lastSeen, canCreateGroups } = old;
        return { ...shape.profile(old), online, lastSeen, canCreateGroups };
      });
    },
    changeMember: async (person: string, change: object) =>
      shape.profile(
        await session.call<shape.OldProfile>(
          "PATCH",
          `/api/members/${person}`,
          change,
        ),
      ),
  };
}

function managementOf(session: Session) {
  const get = <T>(path: string) => session.call<T>("GET", path);
  return {
    removeMember: async (person: string) => {
      await session.call("DELETE", `/api/members/${person}`);
    },
    signOutMember: async (person: string) =>
      (
        await session.call<{ revoked: number }>(
          "POST",
          `/api/members/${person}/revoke-sessions`,
          {},
        )
      ).revoked,
    signOutEverybody: async () =>
      (
        await session.call<{ revoked: number }>(
          "POST",
          "/api/org/force-logout-all",
          {},
        )
      ).revoked,
    settings: async () =>
      shape.settings(await get<shape.OldSettings>("/api/org/settings")),
    changeSettings: async (change: object) => {
      const old = await session.call<shape.OldSettings>(
        "PATCH",
        "/api/org/settings",
        shape.oldSettings(change),
      );
      return shape.settings(old);
    },
    statistics: async () => {
      type Old = {
        members: number;
        online: number;
        conversations: number;
        messages24h: number;
      };
      const { messages24h, ...rest } = await get<Old>("/api/org/stats");
      return { ...rest, messagesToday: messages24h };
    },
    exportData: async () => exported(await get<string>("/api/org/export")),
  };
}

interface OldLine {
  type: "org" | "member" | "conversation" | "message";
  org: { id: string; name: string };
  member: shape.OldProfile & { email: string };
  conversation: { _id: string; type: string; name?: string | null };
  message: {
    conversationId: string;
    seq: number;
    senderId: string;
    type: W.MessageKind;
    text: string | null;
  };
}

/** The old export is one JSON record on each line, as the database has it. */
function exported(text: string): W.Export {
  const lines = (typeof text === "string" ? text : JSON.stringify(text))
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line) as OldLine);
  const of = (type: OldLine["type"]) =>
    lines.filter((line) => line.type === type);
  const [org] = of("org");
  return {
    organization: { id: org?.org.id ?? "", name: org?.org.name ?? "" },
    people: of("member").map(({ member }) => ({
      person: member.userId,
      name: member.name,
      email: member.email,
      role: member.role as W.Role,
    })),
    conversations: of("conversation").map(({ conversation: c }) => ({
      id: c._id,
      kind: c.type,
      name: c.name ?? null,
    })),
    messages: of("message").map(({ message: m }) => ({
      conversation: m.conversationId,
      number: m.seq,
      from: m.senderId,
      kind: m.type,
      text: m.text,
    })),
  };
}
