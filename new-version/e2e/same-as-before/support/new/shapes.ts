// The new version's field names, renamed into the shapes of the tests. What the new version doesn't say stays
// `undefined` here, so that a test sees that it is missing. A field that it leaves out to say "there is none" is `null`.
import type * as W from "../world.ts";

/** What the new version has no answer for. */
export const notSaid = undefined as never;

const MEGABYTE = 1024 * 1024;

/** The settings of an organization. */
export interface NewSettings {
  singleDevice: boolean;
  maxUploadSizeBytes: number;
  callsEnabled: boolean;
  videoEnabled: boolean;
  groupCallsEnabled: boolean;
  screenSharingEnabled: boolean;
  maxCallParticipants: number;
  recordingEnabled: boolean;
  recordingChangedAt?: string;
  recordingRetentionDays: number | null;
}

/** Somebody, as they are named everywhere. */
export interface NewPerson {
  userId: string;
  name: string;
  handle?: string;
  pictureFileId?: string;
}

/** A profile, and with `email` a member in the list of the admins. */
export interface NewProfile extends NewPerson {
  role: "OWNER" | "ADMIN" | "MEMBER";
  bio?: string;
  online: boolean;
  lastSeenAt?: string;
  email?: string;
  createsGroups?: boolean;
}

/** What a message is. */
export type NewMessageType = Uppercase<W.Message["kind"]>;

/** A message. */
export interface NewMessage {
  id: string;
  clientMessageId: string;
  conversationId: string;
  number: number;
  sender: NewPerson;
  type: NewMessageType;
  text?: string;
  file?: { id: string; name: string; contentType: string; sizeBytes: number };
  call?: {
    callId: string;
    video: boolean;
    outcome: "COMPLETED" | "MISSED";
    durationSeconds: number;
    recorded: boolean;
  };
  replyTo?: {
    id: string;
    sender?: NewPerson;
    type: NewMessageType;
    text?: string;
  };
  createdAt: string;
  changedAt: string;
  editedAt?: string;
  deletedAt?: string;
}

/** A conversation. Who is in it is asked for apart. */
export interface NewConversation {
  id: string;
  type: "DIRECT" | "GROUP" | "CHANNEL";
  name?: string;
  pictureFileId?: string;
  createdByUserId?: string;
  myRole: "ADMIN" | "MEMBER";
  memberCount: number;
  lastNumber: number;
  lastMessage?: NewMessage;
  unreadCount: number;
  createdAt: string;
}

/** Somebody in a conversation. */
export interface NewConversationMember extends NewPerson {
  role: "ADMIN" | "MEMBER";
  deliveredNumber?: number;
  readNumber?: number;
}

/** `GROUP` is `group`, and so on. */
export const lower = <T extends string>(value: T): Lowercase<T> =>
  value.toLowerCase() as Lowercase<T>;

/** Renames settings. */
export function settings(from: NewSettings): W.Settings {
  return {
    oneDeviceOnly: from.singleDevice,
    maxUploadMB: from.maxUploadSizeBytes / MEGABYTE,
    calls: from.callsEnabled,
    video: from.videoEnabled,
    groupCalls: from.groupCallsEnabled,
    screenShare: from.screenSharingEnabled,
    maxCallPeople: from.maxCallParticipants,
    recordCalls: from.recordingEnabled,
    recordCallsChangedAt: from.recordingChangedAt ?? null,
    recordingDays: from.recordingRetentionDays,
  };
}

const SETTING_NAMES: Record<string, string> = {
  oneDeviceOnly: "singleDevice",
  calls: "callsEnabled",
  video: "videoEnabled",
  groupCalls: "groupCallsEnabled",
  screenShare: "screenSharingEnabled",
  maxCallPeople: "maxCallParticipants",
  recordCalls: "recordingEnabled",
  recordingDays: "recordingRetentionDays",
};

/** Settings to change, in the new names. Megabytes are bytes now. */
export function newSettings(
  change: Partial<W.Settings>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(change).map(([name, value]) =>
      name === "maxUploadMB"
        ? ["maxUploadSizeBytes", Number(value) * MEGABYTE]
        : [SETTING_NAMES[name] ?? name, value],
    ),
  );
}

/** Renames a profile. */
export function profile(from: NewProfile): W.Profile {
  return {
    person: from.userId,
    name: from.name,
    ...(from.email === undefined ? {} : { email: from.email }),
    picture: from.pictureFileId ?? null,
    handle: from.handle ?? null,
    bio: from.bio ?? null,
    role: lower(from.role),
  };
}

/** Renames a file. */
export const file = (from: NonNullable<NewMessage["file"]>): W.FileInfo => ({
  id: from.id,
  name: from.name,
  type: from.contentType,
  size: from.sizeBytes,
});

/** Renames a message. */
export function message(from: NewMessage): W.Message {
  return {
    id: from.id,
    key: from.clientMessageId,
    conversation: from.conversationId,
    number: from.number,
    from: from.sender.userId,
    kind: lower(from.type),
    text: from.text ?? null,
    file: from.file === undefined ? null : file(from.file),
    ...(from.call === undefined ? {} : { call: callLog(from.call) }),
    replyTo: from.replyTo === undefined ? null : quote(from.replyTo),
    sentAt: from.createdAt,
    changedAt: from.changedAt,
    editedAt: from.editedAt ?? null,
    deletedAt: from.deletedAt ?? null,
  };
}

const quote = (
  from: NonNullable<NewMessage["replyTo"]>,
): NonNullable<W.Message["replyTo"]> => ({
  id: from.id,
  from: from.sender?.userId ?? notSaid,
  kind: lower(from.type),
  text: from.text ?? null,
});

const callLog = (from: NonNullable<NewMessage["call"]>): W.CallLog => ({
  call: from.callId,
  way: notSaid,
  video: from.video,
  status: ({ COMPLETED: "ended", MISSED: "missed" } as const)[from.outcome],
  seconds: from.durationSeconds,
  recorded: from.recorded,
});

/** Renames a conversation. `members` is missing where nobody asked for them, as in a live message. */
export function conversation(
  from: NewConversation,
  members?: NewConversationMember[],
): W.Conversation {
  return {
    id: from.id,
    kind: lower(from.type),
    name: from.name ?? null,
    picture: from.pictureFileId ?? null,
    createdBy: from.createdByUserId ?? notSaid,
    lastNumber: from.lastNumber,
    lastMessage:
      from.lastMessage === undefined ? null : message(from.lastMessage),
    lastMessageAt: from.lastMessage?.createdAt ?? null,
    myRole: lower(from.myRole),
    unread: from.unreadCount,
    people: members?.map(participant) ?? notSaid,
    peopleCount: from.memberCount,
    createdAt: from.createdAt,
  };
}

const participant = (from: NewConversationMember): W.Participant => ({
  person: from.userId,
  role: lower(from.role),
  delivered: from.deliveredNumber ?? notSaid,
  read: from.readNumber ?? notSaid,
});

/** The notice about recording, when this person still has to read it. */
export function notice(from: {
  status: "NONE" | "PENDING" | "CONFIRMED";
  recordingEnabled: boolean;
  changedAt?: string;
}): W.RecordingNotice | null {
  return from.status === "PENDING"
    ? { recording: from.recordingEnabled, changedAt: from.changedAt ?? notSaid }
    : null;
}

/** Renames the way of a call. */
export const way = (route: "DIRECT" | "MEDIA_SERVER"): "direct" | "server" =>
  route === "MEDIA_SERVER" ? "server" : "direct";
