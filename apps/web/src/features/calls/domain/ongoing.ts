import type { CallPerson, KnownCall } from "./call";

/** The calls with this one, in its newest form, the newest first. */
export function withCall(
  calls: readonly KnownCall[],
  call: KnownCall,
): KnownCall[] {
  return [call, ...calls.filter(({ id }) => id !== call.id)];
}

/** The calls after somebody came or left. */
export function withParticipants(
  calls: readonly KnownCall[],
  callId: string,
  participants: readonly CallPerson[],
): KnownCall[] {
  return calls.map((call) =>
    call.id === callId ? { ...call, participants } : call,
  );
}

/** The calls without one that is over. */
export function withoutCall(
  calls: readonly KnownCall[],
  callId: string,
): KnownCall[] {
  return calls.filter(({ id }) => id !== callId);
}

/** The call of a conversation that somebody can enter. A direct one between two others' devices is none. */
export function joinable(
  calls: readonly KnownCall[],
  conversationId?: string,
): KnownCall[] {
  return calls.filter(
    (call) =>
      call.route === "MEDIA_SERVER" &&
      (conversationId === undefined || call.conversationId === conversationId),
  );
}
