import { externalStore } from "@/shared/live/external-store";

const KEY = "call";

const store = externalStore<string | undefined>(
  sessionStorage.getItem(KEY) ?? undefined,
);

const entry = (userId: string, callId: string) => `${userId}/${callId}`;

/**
 * Only the ID of the group call that this tab is in, so that it can offer the way back after a reload. With the ID of the
 * user, so that it is never offered to the next person at this computer.
 */
export const rememberedCall = {
  store,
  isOf: (kept: string | undefined, userId: string, callId: string): boolean =>
    kept === entry(userId, callId),
  set: (userId: string, callId: string): void => {
    store.set(entry(userId, callId));
    sessionStorage.setItem(KEY, entry(userId, callId));
  },
  forget: (): void => {
    store.set(undefined);
    sessionStorage.removeItem(KEY);
  },
};
