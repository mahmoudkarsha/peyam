/** How sound and picture travel: from one browser to the other, or through the media server. The server chooses. */
export type CallRoute = "DIRECT" | "MEDIA_SERVER";

/** Somebody in a call. */
export interface CallPerson {
  userId: string;
  name: string;
  pictureFileId?: string;
}

/** What somebody sends in a call. */
export type Source = "MICROPHONE" | "CAMERA" | "SCREEN";

/** A call as the server describes it. */
export interface KnownCall {
  id: string;
  conversationId: string;
  conversationName?: string;
  route: CallRoute;
  status: "RINGING" | "ONGOING";
  myState: "NONE" | "RINGING" | "JOINED";
  video: boolean;
  recorded: boolean;
  startedBy: CallPerson;
  participants: readonly CallPerson[];
  screenSharedByUserId?: string;
  startedAt: string;
}

/** Whom a call goes to. */
export interface CallTarget {
  conversationId: string;
  /** The name of the group, or of the other person. */
  title: string;
  isGroup: boolean;
  /** Only between two. */
  other?: CallPerson;
}

/** Who may mute, remove and end for others, over what they are. */
export interface Moderator {
  userId: string;
  isGroupAdmin: boolean;
  isOrganizationAdmin: boolean;
}

/** Whether somebody may mute and remove others, and end the call for everybody. The server decides again. */
export function mayModerate(
  call: { route?: CallRoute; startedByUserId?: string },
  person: Moderator,
): boolean {
  if (call.route !== "MEDIA_SERVER") return false;
  return (
    call.startedByUserId === person.userId ||
    person.isGroupAdmin ||
    person.isOrganizationAdmin
  );
}

/** Whether a call belongs to a group: only those have a name. */
export function isGroupCall(
  call: Pick<KnownCall, "conversationName">,
): boolean {
  return call.conversationName !== undefined;
}

/** The other person of a call between two, as far as the call names them. */
export function otherOf(call: KnownCall, me: string): CallPerson | undefined {
  return [call.startedBy, ...call.participants].find(
    ({ userId }) => userId !== me,
  );
}

/** The target that a known call belongs to. */
export function targetOf(
  call: KnownCall,
  me: string,
  unknownName: string,
): CallTarget {
  const isGroup = isGroupCall(call);
  const other = isGroup ? undefined : otherOf(call, me);
  return {
    conversationId: call.conversationId,
    title: call.conversationName ?? other?.name ?? unknownName,
    isGroup,
    ...(other && { other }),
  };
}
