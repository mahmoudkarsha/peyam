import type { LiveConnection, LiveState } from "./connection";
import { externalStore } from "./external-store";
import type { ClientMessages, ServerEvent } from "./messages";
import { LiveRefusal } from "./refusal";

// The one connection of the tab, for whoever sends or shows its state.

let current: LiveConnection | undefined;

/** The state of the live connection. */
export const liveState = externalStore<LiveState>({ status: "connecting" });

/** Makes this the connection of the tab, or none. */
export function setLive(connection: LiveConnection | undefined): void {
  current = connection;
  if (!connection) liveState.set({ status: "connecting" });
}

/** Whether a message can be sent now. */
export function isLive(): boolean {
  return current?.isOnline() ?? false;
}

/**
 * Sends a message over the connection.
 *
 * @throws LiveRefusal with `NO_CONNECTION` without one, and with the code of a refusal.
 */
export function sendLive<Type extends keyof ClientMessages>(
  type: Type,
  body: ClientMessages[Type]["body"],
): Promise<ClientMessages[Type]["reply"]> {
  return (
    current?.send(type, body) ??
    Promise.reject(new LiveRefusal("NO_CONNECTION"))
  );
}

/** Connects again now. */
export function retryLive(): void {
  current?.retry();
}

const listeners = new Set<(event: ServerEvent) => void>();

/**
 * Hears every message of the server, also of the next connections. For features beside the chat, such as calls.
 *
 * @returns Stops listening.
 */
export function onLiveEvent(
  listener: (event: ServerEvent) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tells the listeners. Only the owner of the connection calls it. */
export function emitLiveEvent(event: ServerEvent): void {
  for (const listener of listeners) listener(event);
}
