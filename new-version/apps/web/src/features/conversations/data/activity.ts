import { externalStore, useStore } from "@/shared/live/external-store";
import type { Person } from "@/shared/http";

// What the list shows that isn't stored anywhere: who writes, and where a message couldn't be sent.

/** Somebody hides after this long without another sign. */
const TYPING_LASTS_MS = 6_000;

const typing = externalStore<ReadonlyMap<string, readonly Person[]>>(new Map());
const failed = externalStore<ReadonlySet<string>>(new Set());
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Somebody writes, or stopped. */
export function setTyping(
  conversationId: string,
  person: Person,
  isTyping: boolean,
): void {
  const key = `${conversationId}/${person.userId}`;
  clearTimeout(timers.get(key));
  const others = (typing.get().get(conversationId) ?? []).filter(
    ({ userId }) => userId !== person.userId,
  );
  const next = new Map(typing.get());
  next.set(conversationId, isTyping ? [...others, person] : others);
  typing.set(next);
  if (!isTyping) return;
  timers.set(
    key,
    setTimeout(() => {
      setTyping(conversationId, person, false);
    }, TYPING_LASTS_MS),
  );
}

/** Where a message waits that the server refused. */
export function setFailed(conversationIds: ReadonlySet<string>): void {
  failed.set(conversationIds);
}

/** Forgets both, at the end of a session. */
export function clearActivity(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  typing.set(new Map());
  failed.set(new Set());
}

const NOBODY: readonly Person[] = [];

/** Who writes in a conversation now. */
export function useTyping(conversationId: string): readonly Person[] {
  return useStore(typing).get(conversationId) ?? NOBODY;
}

/** Whether a message of this conversation couldn't be sent. */
export function useHasFailed(conversationId: string): boolean {
  return useStore(failed).has(conversationId);
}
