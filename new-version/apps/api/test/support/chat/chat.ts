import { randomUUID } from "node:crypto";
import type { ConversationResponse } from "@/contexts/chat/features/conversations/index.js";
import type { ChangeList } from "@/contexts/chat/features/changes/application/change.service.js";
import type { MessageHistory } from "@/contexts/chat/features/messages/application/message.service.js";
import { ChatLive } from "@/contexts/chat/shared/chat-live.js";
import type { MessageResponse } from "@/contexts/chat/shared/message.js";
import { ReadyFiles } from "@/contexts/chat/shared/ready-files.js";
import { startApp, type TestApp } from "../app.js";
import type { Member } from "../people.js";
import { FakeFiles } from "./fake-files.js";
import { RecordedLive } from "./recorded-live.js";

/** The app, with what people hear and the files that they uploaded. */
export interface ChatApp extends TestApp {
  readonly live: RecordedLive;
  readonly files: FakeFiles;
}

/** Without the jobs, unless a test is about them. */
export async function startChat({ receives = false } = {}): Promise<ChatApp> {
  const live = new RecordedLive();
  const files = new FakeFiles();
  const test = await startApp({
    receives,
    fakes: [
      { of: ChatLive, value: live },
      { of: ReadyFiles, value: files },
    ],
  });
  live.watch(test);
  return { ...test, live, files };
}

/** The conversation of two people. */
export async function direct(
  who: Member,
  other: Member,
): Promise<ConversationResponse> {
  const answer = await who
    .put(`/v1/direct-conversations/${other.id}`, {})
    .expect(200);
  return answer.body as ConversationResponse;
}

/** A group or a channel with these people. */
export async function group(
  who: Member,
  others: readonly Member[],
  type: "GROUP" | "CHANNEL" = "GROUP",
): Promise<ConversationResponse> {
  const answer = await who
    .post("/v1/conversations", {
      type,
      name: "Team",
      memberUserIds: others.map(({ id }) => id),
    })
    .expect(201);
  return answer.body as ConversationResponse;
}

/** Sends something and gives the whole answer. */
export const post = (who: Member, conversationId: string, values: object) =>
  who.post(`/v1/conversations/${conversationId}/messages`, {
    clientMessageId: randomUUID(),
    ...values,
  });

/** Writes a text. */
export async function write(
  who: Member,
  conversationId: string,
  text: string,
  replyToMessageId?: string,
): Promise<MessageResponse> {
  const answer = await post(who, conversationId, {
    type: "TEXT",
    text,
    replyToMessageId,
  }).expect(201);
  return answer.body as MessageResponse;
}

/** Writes several texts, in their order. */
export async function writeAll(
  who: Member,
  conversationId: string,
  texts: readonly string[],
): Promise<MessageResponse[]> {
  const written: MessageResponse[] = [];
  for (const text of texts)
    // oxlint-disable-next-line no-await-in-loop -- in their order
    written.push(await write(who, conversationId, text));
  return written;
}

/** A conversation as somebody sees it now. */
export async function seen(
  who: Member,
  conversationId: string,
): Promise<ConversationResponse> {
  const answer = await who
    .get(`/v1/conversations/${conversationId}`)
    .expect(200);
  return answer.body as ConversationResponse;
}

/** Messages of a conversation: `?afterNumber=3`. */
export async function history(
  who: Member,
  conversationId: string,
  query = "",
): Promise<MessageHistory> {
  const answer = await who
    .get(`/v1/conversations/${conversationId}/messages${query}`)
    .expect(200);
  return answer.body as MessageHistory;
}

/** From where somebody later asks for changes. */
export async function cursorOf(who: Member): Promise<string> {
  const answer = await who.get("/v1/conversations").expect(200);
  return (answer.body as { changesCursor: string }).changesCursor;
}

/** One answer with what changed. */
export async function changes(
  who: Member,
  cursor: string,
  limit = 100,
): Promise<ChangeList> {
  const answer = await who
    .get(`/v1/changes?cursor=${cursor}&limit=${String(limit)}`)
    .expect(200);
  return answer.body as ChangeList;
}

/** Adds people to a group. */
export const add = (
  who: Member,
  conversationId: string,
  others: readonly Member[],
) =>
  who.post(`/v1/conversations/${conversationId}/members`, {
    userIds: others.map(({ id }) => id),
  });

/** Takes somebody out of a group, or leaves it. */
export const remove = (who: Member, conversationId: string, whom: Member) =>
  who.delete(`/v1/conversations/${conversationId}/members/${whom.id}`);
