import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ChatLive, type ChatNews } from "@/contexts/chat/shared/chat-live.js";
import type { TestApp } from "../app.js";

/** Remembers what everybody would hear, as if each had one device connected all the time. */
export class RecordedLive extends ChatLive {
  private readonly heard = new Map<string, ChatNews[]>();
  private readonly rooms = new Map<string, Set<string>>();
  private uow: UnitOfWork | undefined;

  /** From now on, whatever is told inside a transaction is an error, as in the real one. */
  watch({ app }: TestApp): void {
    this.uow = app.get(UnitOfWork);
  }

  /** What somebody heard since the last time. */
  takeOf(userId: string): ChatNews[] {
    const news = this.heard.get(userId) ?? [];
    this.heard.delete(userId);
    return news;
  }

  /** The types of it: `MESSAGE_CREATED`. */
  typesOf(userId: string): string[] {
    return this.takeOf(userId).map(({ type }) => type);
  }

  forget(): void {
    this.heard.clear();
  }

  /** Who hears what is sent to a conversation. */
  inRoom(conversationId: string): string[] {
    return [...(this.rooms.get(conversationId) ?? [])].toSorted();
  }

  async toPeople(
    _: string,
    userIds: readonly string[],
    news: ChatNews,
  ): Promise<void> {
    this.refuseInside();
    // As it arrives: a `Date` or something undefined would be another thing then.
    const arrived = JSON.parse(JSON.stringify(news)) as ChatNews;
    for (const userId of userIds)
      this.heard.set(userId, [...(this.heard.get(userId) ?? []), arrived]);
    return Promise.resolve();
  }

  async toConversation(
    organizationId: string,
    conversationId: string,
    news: ChatNews,
    { exceptUserId }: { readonly exceptUserId?: string } = {},
  ): Promise<void> {
    await this.toPeople(
      organizationId,
      this.inRoom(conversationId).filter((userId) => userId !== exceptUserId),
      news,
    );
  }

  async enter(
    _: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    this.refuseInside();
    this.rooms.set(
      conversationId,
      new Set([...this.inRoom(conversationId), ...userIds]),
    );
    return Promise.resolve();
  }

  async leave(
    _: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    this.refuseInside();
    for (const userId of userIds)
      this.rooms.get(conversationId)?.delete(userId);
    return Promise.resolve();
  }

  async close(_: string, conversationId: string): Promise<void> {
    this.refuseInside();
    this.rooms.delete(conversationId);
    return Promise.resolve();
  }

  private refuseInside(): void {
    if (this.uow?.organizationId !== undefined)
      throw new Error("This is told inside a transaction");
  }
}
