import { http, HttpResponse } from "msw";
import { server } from "./server";
import { asUser, me } from "./world";

/** The signed-in person of the tests. */
export const ME = { userId: me().user.id, name: "Rojda Aram" };
export const DILAN = {
  userId: "55555555-5555-4555-8555-555555555555",
  name: "Dilan Azad",
  handle: "dilan",
};
export const DIRECT_ID = "66666666-6666-4666-8666-666666666666";
export const GROUP_ID = "77777777-7777-4777-8777-777777777777";

const at = (minute: number) =>
  `2026-12-01T08:${String(minute % 60).padStart(2, "0")}:00Z`;

/** A message of the direct conversation, from Dilan unless the test says otherwise. */
export function message(number: number, changes: object = {}) {
  return {
    id: `message-${String(number)}`,
    clientMessageId: `client-${String(number)}`,
    conversationId: DIRECT_ID,
    number,
    sender: DILAN,
    type: "TEXT",
    text: `Text ${String(number)}`,
    createdAt: at(number),
    changedAt: at(number),
    ...changes,
  };
}

export function direct(changes: object = {}) {
  return {
    id: DIRECT_ID,
    type: "DIRECT",
    otherMember: DILAN,
    myRole: "MEMBER",
    memberCount: 2,
    lastNumber: 1,
    lastMessage: message(1),
    unreadCount: 0,
    myDeliveredNumber: 1,
    myReadNumber: 1,
    lastActivityAt: at(1),
    createdAt: at(0),
    ...changes,
  };
}

export function group(changes: object = {}) {
  return {
    id: GROUP_ID,
    type: "GROUP",
    name: "Harvest",
    myRole: "ADMIN",
    memberCount: 2,
    lastNumber: 0,
    unreadCount: 2,
    myDeliveredNumber: 0,
    myReadNumber: 0,
    lastActivityAt: at(0),
    createdAt: at(0),
    ...changes,
  };
}

/** A person with these conversations and this history. It answers with the messages that the app sent. */
export function aChat({
  conversations = [direct()] as object[],
  messages = [message(1)] as object[],
} = {}) {
  asUser();
  const sent: Record<string, unknown>[] = [];
  server.use(
    http.get("*/v1/conversations", () =>
      HttpResponse.json({ items: conversations, changesCursor: "c0" }),
    ),
    http.get("*/v1/presences", () =>
      HttpResponse.json({ items: [{ userId: DILAN.userId, online: true }] }),
    ),
    http.get("*/v1/organization-settings", () =>
      HttpResponse.json({ maxUploadSizeBytes: 1_000_000 }),
    ),
    http.get("*/v1/conversations/:id/messages", () =>
      HttpResponse.json({ items: messages, hasMore: false }),
    ),
    http.put("*/v1/conversations/:id/receipt", () =>
      HttpResponse.json({
        userId: ME.userId,
        deliveredNumber: 1,
        readNumber: 1,
      }),
    ),
    http.post("*/v1/conversations/:id/messages", async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(body);
      return HttpResponse.json(
        message(1 + sent.length, { ...body, sender: ME }),
        { status: 201 },
      );
    }),
  );
  return { sent };
}
