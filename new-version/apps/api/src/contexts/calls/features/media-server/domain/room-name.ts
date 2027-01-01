/** A call, and whose it is. */
export interface CallPlace {
  readonly organizationId: string;
  readonly callId: string;
}

const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const ROOM = new RegExp(`^(${ID})\\.(${ID})$`);

/** The room of a call on the media server. It has only random IDs in it, and says whose it is: an event brings nothing else. */
export const roomNameOf = ({ organizationId, callId }: CallPlace): string =>
  `${organizationId}.${callId}`;

/** Undefined for a room that isn't ours. */
export function placeOfRoom(name: string): CallPlace | undefined {
  const [, organizationId, callId] = ROOM.exec(name) ?? [];
  return organizationId === undefined || callId === undefined
    ? undefined
    : { organizationId, callId };
}
