// What a signed-in person of the old version does with conversations, files, notifications, calls and recordings.
import type { Receiver } from "../push-receiver.ts";
import type * as W from "../world.ts";
import type { Session } from "./http.ts";
import { refusal } from "./refusals.ts";
import * as shape from "./shapes.ts";

const at = (id: string) => `/api/conversations/${id}`;

/** What one does with conversations and their messages. */
export const conversationsOf = (session: Session) => ({
  ...groupsOf(session),
  ...messagesOf(session),
});

function groupsOf(session: Session) {
  const one = async (method: string, path: string, body?: unknown) =>
    shape.conversation(
      await session.call<shape.OldConversation>(method, path, body),
    );
  return {
    conversations: async () =>
      (
        await session.call<shape.OldConversation[]>("GET", "/api/conversations")
      ).map(shape.conversation),
    conversation: (id: string) => one("GET", at(id)),
    writeTo: (userId: string) =>
      one("POST", "/api/conversations/direct", { userId }),
    createGroup: (
      name: string,
      memberIds: string[],
      type: "group" | "channel" = "group",
    ) => one("POST", "/api/conversations/groups", { type, name, memberIds }),
    changeConversation: (
      id: string,
      change: { name?: string; picture?: string | null },
    ) => {
      const { picture, ...rest } = change;
      return one(
        "PATCH",
        at(id),
        picture === undefined ? rest : { ...rest, avatarFileId: picture },
      );
    },
    deleteConversation: async (id: string) => {
      await session.call("DELETE", at(id));
    },
    addPeople: (id: string, userIds: string[]) =>
      one("POST", `${at(id)}/members`, { userIds }),
    removeFromConversation: async (id: string, userId: string) => {
      await session.call("DELETE", `${at(id)}/members/${userId}`);
    },
    setConversationRole: (
      id: string,
      userId: string,
      role: "admin" | "member",
    ) => one("PUT", `${at(id)}/members/${userId}/role`, { role }),
  };
}

function messagesOf(session: Session) {
  return {
    messages: async (
      id: string,
      page: { before?: number; changedSince?: string; limit?: number } = {},
    ) => {
      const query = new URLSearchParams();
      if (page.before !== undefined)
        query.set("beforeSeq", String(page.before));
      if (page.changedSince !== undefined)
        query.set("updatedSince", page.changedSince);
      if (page.limit !== undefined) query.set("limit", String(page.limit));
      const old = await session.call<shape.OldMessage[]>(
        "GET",
        `${at(id)}/messages?${query.toString()}`,
      );
      return old.map(shape.message);
    },
  };
}

/** A file or a recording with its bytes. */
async function fetched(
  session: Session,
  path: string,
  range?: [number, number],
): Promise<W.Download> {
  const headers: Record<string, string> = range
    ? { range: `bytes=${String(range[0])}-${String(range[1])}` }
    : {};
  const answer = await session.raw("GET", path, { headers });
  if (answer.status >= 300)
    throw refusal(answer.status, JSON.parse(answer.body.toString("utf8")));
  return {
    status: answer.status === 206 ? "part" : "whole",
    type: String(answer.headers["content-type"]),
    bytes: answer.body,
    as: String(answer.headers["content-disposition"]).startsWith("inline")
      ? "shown"
      : "saved",
  };
}

/** What one does with files. */
export function filesOf(session: Session) {
  return {
    upload: async (
      name: string,
      content: Buffer,
      as: "message" | "picture" | "group-picture" = "message",
    ) => {
      const purpose = {
        message: "message",
        picture: "avatar",
        "group-picture": "conversation-avatar",
      }[as];
      type Old = { fileId: string; name: string; mime: string; size: number };
      const old = await session.upload<Old>(
        `/api/files?purpose=${purpose}`,
        name,
        content,
      );
      return { id: old.fileId, name: old.name, type: old.mime, size: old.size };
    },
    download: (id: string, range?: [number, number]) =>
      fetched(session, `/api/files/${id}`, range),
    pictureOf: (person: string) => fetched(session, `/api/avatars/${person}`),
  };
}

/** What one does with push messages. */
export function notificationsOf(session: Session) {
  return {
    pushSettings: async () => {
      type Old = {
        webPush: { enabled: boolean; publicKey: string | null };
        fcm: { enabled: boolean };
      };
      const old = await session.call<Old>("GET", "/api/push/config");
      return {
        browser: { enabled: old.webPush.enabled, key: old.webPush.publicKey },
        phone: old.fcm,
      };
    },
    subscribeBrowser: async (push: W.PushReceiver) => {
      const { subscription } = (push as W.PushReceiver & { receiver: Receiver })
        .receiver;
      await session.call("POST", "/api/push/subscriptions", subscription);
    },
    unsubscribeBrowser: async (push: W.PushReceiver) => {
      const { endpoint } = (push as W.PushReceiver & { receiver: Receiver })
        .receiver.subscription;
      await session.call("DELETE", "/api/push/subscriptions", { endpoint });
    },
    registerPhone: async (token: string, platform: "android" | "ios") => {
      await session.call("POST", "/api/push/devices", { token, platform });
    },
    unregisterPhone: async (token: string) => {
      await session.call("DELETE", "/api/push/devices", { token });
    },
  };
}
