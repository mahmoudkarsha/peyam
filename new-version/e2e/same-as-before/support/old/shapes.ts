// The old version's field names, renamed into the shapes of the tests.
import type * as W from "../world.ts";

/** The old settings. */
export interface OldSettings {
  singleDevice: boolean;
  maxUploadMB: number;
  allowCalls: boolean;
  allowVideo: boolean;
  allowGroupCalls: boolean;
  allowScreenShare: boolean;
  maxCallParticipants: number;
  recordCalls: boolean;
  recordCallsChangedAt: string | null;
  recordingRetentionDays: number | null;
}

/** The old profile. */
export interface OldProfile {
  userId: string;
  name: string;
  email?: string;
  image: string | null;
  handle: string | null;
  bio: string | null;
  role: string;
}

/** The old message. */
export interface OldMessage {
  id: string;
  uid: string;
  conversationId: string;
  seq: number;
  senderId: string;
  type: W.MessageKind;
  text: string | null;
  file: { fileId: string; name: string; mime: string; size: number } | null;
  call?: {
    callId: string;
    mode: string;
    video: boolean;
    status: "missed" | "ended";
    durationSec: number;
    recorded: boolean;
  } | null;
  replyTo: {
    id: string;
    senderId: string;
    type: W.MessageKind;
    text: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  deletedAt: string | null;
}

/** The old conversation. */
export interface OldConversation {
  id: string;
  type: "direct" | "group" | "channel";
  name: string | null;
  avatarFileId: string | null;
  createdBy: string;
  lastSeq: number;
  lastMessage: OldMessage | null;
  lastMessageAt: string | null;
  myRole: "admin" | "member";
  unreadCount: number;
  members: {
    userId: string;
    role: "admin" | "member";
    deliveredSeq: number;
    readSeq: number;
  }[];
  memberCount: number;
  createdAt: string;
}

/** A path through the media server, or from one device to the other. */
export const way = (mode: string | undefined): "direct" | "server" =>
  mode === "sfu" ? "server" : "direct";

/** Renames settings. */
export function settings(old: OldSettings): W.Settings {
  return {
    oneDeviceOnly: old.singleDevice,
    maxUploadMB: old.maxUploadMB,
    calls: old.allowCalls,
    video: old.allowVideo,
    groupCalls: old.allowGroupCalls,
    screenShare: old.allowScreenShare,
    maxCallPeople: old.maxCallParticipants,
    recordCalls: old.recordCalls,
    recordCallsChangedAt: old.recordCallsChangedAt,
    recordingDays: old.recordingRetentionDays,
  };
}

const SETTING_NAMES: Record<string, string> = {
  oneDeviceOnly: "singleDevice",
  maxUploadMB: "maxUploadMB",
  calls: "allowCalls",
  video: "allowVideo",
  groupCalls: "allowGroupCalls",
  screenShare: "allowScreenShare",
  maxCallPeople: "maxCallParticipants",
  recordCalls: "recordCalls",
  recordingDays: "recordingRetentionDays",
};

/** Settings to change, in the old names. */
export function oldSettings(change: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(change).map(([name, value]) => [
      SETTING_NAMES[name] ?? name,
      value,
    ]),
  );
}

/** Renames a profile. */
export function profile(old: OldProfile): W.Profile {
  const { userId, name, email, image, handle, bio, role } = old;
  const mail = email === undefined ? {} : { email };
  return {
    person: userId,
    name,
    ...mail,
    picture: image,
    handle,
    bio,
    role: role as W.Role,
  };
}

/** Renames a message. */
export function message(old: OldMessage): W.Message {
  const { file, call, replyTo } = old;
  return {
    id: old.id,
    key: old.uid,
    conversation: old.conversationId,
    number: old.seq,
    from: old.senderId,
    kind: old.type,
    text: old.text,
    file:
      file === null
        ? null
        : {
            id: file.fileId,
            name: file.name,
            type: file.mime,
            size: file.size,
          },
    ...(call ? { call: callLog(call) } : {}),
    replyTo:
      replyTo === null
        ? null
        : {
            id: replyTo.id,
            from: replyTo.senderId,
            kind: replyTo.type,
            text: replyTo.text,
          },
    sentAt: old.createdAt,
    changedAt: old.updatedAt,
    editedAt: old.editedAt,
    deletedAt: old.deletedAt,
  };
}

function callLog(old: NonNullable<OldMessage["call"]>): W.CallLog {
  const { callId, mode, video, status, durationSec, recorded } = old;
  return {
    call: callId,
    way: way(mode),
    video,
    status,
    seconds: durationSec,
    recorded,
  };
}

/** Renames a conversation. */
export function conversation(old: OldConversation): W.Conversation {
  return {
    id: old.id,
    kind: old.type,
    name: old.name,
    picture: old.avatarFileId,
    createdBy: old.createdBy,
    lastNumber: old.lastSeq,
    lastMessage: old.lastMessage === null ? null : message(old.lastMessage),
    lastMessageAt: old.lastMessageAt,
    myRole: old.myRole,
    unread: old.unreadCount,
    people: old.members.map((m) => ({
      person: m.userId,
      role: m.role,
      delivered: m.deliveredSeq,
      read: m.readSeq,
    })),
    peopleCount: old.memberCount,
    createdAt: old.createdAt,
  };
}
