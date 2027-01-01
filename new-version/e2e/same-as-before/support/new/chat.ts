// What a signed-in person of the new version does with conversations, messages and notifications.
import type { Receiver } from "../push-receiver.ts";
import type * as W from "../world.ts";
import type { Session } from "./http.ts";
import { idOf } from "./refusals.ts";
import * as shape from "./shapes.ts";

const at = (id: string) => `/v1/conversations/${id}`;

/** What one does with conversations and their messages. */
export const conversationsOf = (session: Session) => ({
  ...readingOf(session),
  ...groupsOf(session),
  ...messagesOf(session),
});

/** The members left the conversation itself (`contract-rules.md`, decision 4), so they are a second question. */
async function whole(
  session: Session,
  found: shape.NewConversation,
): Promise<W.Conversation> {
  const members = await session.all<shape.NewConversationMember>(
    `${at(found.id)}/members`,
  );
  return shape.conversation(found, members);
}

async function one(
  session: Session,
  ...asked: Parameters<Session["call"]>
): Promise<W.Conversation> {
  return whole(session, await session.call<shape.NewConversation>(...asked));
}

function readingOf(session: Session) {
  return {
    conversations: async () =>
      Promise.all(
        (await session.all<shape.NewConversation>("/v1/conversations")).map(
          (found) => whole(session, found),
        ),
      ),
    conversation: (id: string) => one(session, "GET", at(id)),
    writeTo: (userId: string) =>
      one(session, "PUT", `/v1/direct-conversations/${userId}`),
  };
}

function groupsOf(session: Session) {
  return {
    createGroup: (
      name: string,
      memberUserIds: string[],
      kind: "group" | "channel" = "group",
    ) =>
      one(
        session,
        "POST",
        "/v1/conversations",
        { type: kind.toUpperCase(), name, memberUserIds },
        { FORBIDDEN: "cannot-create-groups" },
      ),
    changeConversation: (
      id: string,
      { picture, ...rest }: { name?: string; picture?: string | null },
    ) =>
      one(
        session,
        "PATCH",
        at(id),
        picture === undefined ? rest : { ...rest, pictureFileId: picture },
      ),
    deleteConversation: async (id: string) => {
      await session.call("DELETE", at(id));
    },
    addPeople: (id: string, userIds: string[]) =>
      one(session, "POST", `${at(id)}/members`, { userIds }),
    removeFromConversation: async (id: string, userId: string) => {
      await session.call("DELETE", `${at(id)}/members/${userId}`);
    },
    setConversationRole: async (
      id: string,
      userId: string,
      role: "admin" | "member",
    ) => {
      await session.call("PATCH", `${at(id)}/members/${userId}`, {
        role: role.toUpperCase(),
      });
      // The answer is the member. The conversation is a second question.
      return one(session, "GET", at(id));
    },
  };
}

function messagesOf(session: Session) {
  return {
    messages: async (
      id: string,
      page: { before?: number; changedSince?: string; limit?: number } = {},
    ) => {
      if (page.changedSince !== undefined)
        throw new Error("the new version can't be asked by a time");
      const query = new URLSearchParams();
      if (page.before !== undefined)
        query.set("beforeNumber", String(page.before));
      if (page.limit !== undefined) query.set("limit", String(page.limit));
      const { items } = await session.call<{ items: shape.NewMessage[] }>(
        "GET",
        `${at(id)}/messages?${query.toString()}`,
      );
      return items.map(shape.message);
    },
  };
}

const receiverOf = (push: W.PushReceiver): Receiver =>
  (push as W.PushReceiver & { receiver: Receiver }).receiver;

/**
 * What one does with push messages. They are ended by the ID that the new version gave when they were registered.
 *
 * @param ids - Those IDs, of everybody in the test: somebody may try the one of somebody else.
 */
export function notificationsOf(session: Session, ids: Map<string, string>) {
  const register = async (path: string, name: string, body: object) => {
    const { id } = await session.call<{ id: string }>("POST", path, body);
    ids.set(name, id);
  };
  const end = async (path: string, name: string) => {
    await session.call("DELETE", `${path}/${ids.get(name) ?? idOf(name)}`);
  };
  return {
    pushSettings: async () => {
      type Said = {
        webPushEnabled: boolean;
        webPushPublicKey?: string;
        phonePushEnabled: boolean;
      };
      const said = await session.call<Said>("GET", "/v1/push-settings");
      return {
        browser: {
          enabled: said.webPushEnabled,
          key: said.webPushPublicKey ?? null,
        },
        phone: { enabled: said.phonePushEnabled },
      };
    },
    subscribeBrowser: async (push: W.PushReceiver) => {
      const { subscription } = receiverOf(push);
      await register(
        "/v1/push-subscriptions",
        subscription.endpoint,
        subscription,
      );
    },
    unsubscribeBrowser: (push: W.PushReceiver) =>
      end("/v1/push-subscriptions", receiverOf(push).subscription.endpoint),
    registerPhone: (token: string, system: "android" | "ios") =>
      register("/v1/push-devices", token, {
        token,
        platform: system.toUpperCase(),
      }),
    unregisterPhone: (token: string) => end("/v1/push-devices", token),
  };
}
