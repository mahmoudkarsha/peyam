import { localStore } from "@/shared/live/local-store";

/** What was written and not sent, by conversation, also after a reload. */
export function loadDraft(conversationId: string): Promise<string | undefined> {
  return localStore.get<string>(`drafts/${conversationId}`);
}

/** Keeps or forgets it. */
export function saveDraft(conversationId: string, text: string): void {
  const key = `drafts/${conversationId}`;
  void (text === "" ? localStore.delete(key) : localStore.set(key, text));
}
