/**
 * The shapes of the answers that the tests compare. Every driver gives exactly these fields: it renames and
 * rearranges what its version answers, and never works anything out.
 */

/** A time as text. Tests check its form, and once that it is now. */
export type Time = string;

/**
 * Why something was refused. A driver translates its version's way of saying no into one of these.
 * The general ones come first; the others name a rule.
 */
export type Why =
  | "not-signed-in"
  | "not-allowed"
  | "not-found"
  | "invalid"
  | "taken"
  | "no-longer-valid"
  | "too-large"
  | "too-many"
  | "unavailable"
  | "no-organization"
  | "not-a-member"
  | "organization-suspended"
  | "account-exists"
  | "other-email"
  | "owner-only"
  | "cannot-create-groups"
  | "channel-read-only"
  | "handle-taken"
  | "unsupported-file"
  | "not-an-image"
  | "calls-disabled"
  | "video-disabled"
  | "calls-not-in-channels"
  | "group-calls-disabled"
  | "screen-share-disabled"
  | "removed-from-call"
  | "recording-unavailable"
  | "must-go-through-server"
  | "call-running"
  | "already-in-call"
  | "busy"
  | "call-full"
  | "no-such-call"
  | "not-in-call";

/** The role of somebody in an organization. */
export type Role = "owner" | "admin" | "member";

/** The four languages. */
export type Language = "ku" | "ar" | "tr" | "en";

/** The settings of an organization. */
export interface Settings {
  oneDeviceOnly: boolean;
  maxUploadMB: number;
  calls: boolean;
  video: boolean;
  groupCalls: boolean;
  screenShare: boolean;
  maxCallPeople: number;
  recordCalls: boolean;
  recordCallsChangedAt: Time | null;
  /** `null`: recordings are kept for ever. */
  recordingDays: number | null;
}

/** A member, as others of the organization see them. `email` is only there for those who may see it. */
export interface Profile {
  person: string;
  name: string;
  email?: string;
  /** The address of the picture, or `null`. */
  picture: string | null;
  handle: string | null;
  bio: string | null;
  role: Role;
}

/** A member in the list of the organization's admins. */
export interface DirectoryEntry extends Profile {
  online: boolean;
  lastSeen: Time | null;
  canCreateGroups: boolean;
}

/** An organization, as a member knows it. */
export interface Organization {
  id: string;
  name: string;
  slug: string;
}

/** What the member still has to read about recording. */
export interface RecordingNotice {
  recording: boolean;
  changedAt: Time;
}

/** Everything about oneself. */
export interface Me {
  person: string;
  name: string;
  email: string;
  picture: string | null;
  language: Language;
  operator: boolean;
  organizations: { organization: string; name: string; role: Role }[];
  /** The organization that is in use now. */
  current: {
    organization: Organization;
    role: Role;
    settings: Settings;
    profile: Profile;
    may: { administer: boolean; own: boolean; createGroups: boolean };
    recordingNotice: RecordingNotice | null;
  } | null;
}

/** An invitation, as the invited person sees it before joining. */
export interface Invitation {
  id: string;
  email: string;
  organizationName: string;
  role: Role;
  state: "pending" | "accepted" | "cancelled" | "rejected";
  expiresAt: Time;
  hasAccount: boolean;
}

/** An invitation in the list of an organization. */
export interface SentInvitation {
  id: string;
  email: string;
  role: Role;
  state: "pending" | "accepted" | "cancelled" | "rejected";
}

/** A file. */
export interface FileInfo {
  id: string;
  name: string;
  type: string;
  size: number;
}

/** A downloaded file or recording. */
export interface Download {
  status: "whole" | "part";
  type: string;
  bytes: Buffer;
  /** Shown in the page, or saved. */
  as: "shown" | "saved";
}

/** The kinds of messages that people write. */
export type MessageKind =
  | "text"
  | "file"
  | "image"
  | "audio"
  | "voice"
  | "video"
  | "like"
  | "system"
  | "call";

/** The log of a call in a conversation. */
export interface CallLog {
  call: string;
  way: "direct" | "server";
  video: boolean;
  status: "missed" | "ended";
  seconds: number;
  recorded: boolean;
}

/** A message. */
export interface Message {
  id: string;
  /** The ID that the writer's app gave it. */
  key: string;
  conversation: string;
  number: number;
  from: string;
  kind: MessageKind;
  text: string | null;
  file: FileInfo | null;
  /** Only on messages of the kind `call`. */
  call?: CallLog;
  replyTo: {
    id: string;
    from: string;
    kind: MessageKind;
    text: string | null;
  } | null;
  sentAt: Time;
  changedAt: Time;
  editedAt: Time | null;
  deletedAt: Time | null;
}

/** Somebody in a conversation, with the numbers of the last message that reached them and that they read. */
export interface Participant {
  person: string;
  role: "admin" | "member";
  delivered: number;
  read: number;
}

/** A conversation, as one of its members sees it. */
export interface Conversation {
  id: string;
  kind: "direct" | "group" | "channel";
  name: string | null;
  picture: string | null;
  createdBy: string;
  lastNumber: number;
  lastMessage: Message | null;
  lastMessageAt: Time | null;
  myRole: "admin" | "member";
  unread: number;
  people: Participant[];
  peopleCount: number;
  createdAt: Time;
}

/** An organization, as we (the operators) see it. */
export interface Customer {
  id: string;
  name: string;
  slug: string;
  suspended: boolean;
  settings: Settings;
  members: number;
  createdAt: Time;
}

/** A person, as we (the operators) see them. */
export interface Account {
  email: string;
  name: string;
  operator: boolean;
  blocked: boolean;
}

/** The export of an organization. */
export interface Export {
  organization: { id: string; name: string };
  people: { person: string; name: string; email: string; role: Role }[];
  conversations: { id: string; kind: string; name: string | null }[];
  messages: {
    conversation: string;
    number: number;
    from: string;
    kind: MessageKind;
    text: string | null;
  }[];
}

/** The servers that a device uses to reach another one. */
export interface Network {
  servers: { urls: string[]; username?: string; password?: string }[];
  validSeconds: number;
}

/** How to get into a call that runs through the media server. */
export interface Media {
  url: string;
  token: string;
  /** What the token says. */
  room: string;
  who: string;
  mayJoin: boolean;
  maySend: string[];
}

/** The answer to starting or joining a call. */
export interface Joined {
  /** Empty for a new call from one device to the other: it gets its ID when it rings. */
  call: string;
  conversation: string;
  way: "direct" | "server";
  video: boolean;
  recorded: boolean;
  media: Media | null;
}

/** A call that runs through the media server. */
export interface RunningCall {
  call: string;
  conversation: string;
  startedBy: string;
  video: boolean;
  recorded: boolean;
  people: string[];
  screenSharedBy: string | null;
  startedAt: Time;
}

/** A call that rings, for a phone that a push message woke. */
export interface RingingCall {
  call: string;
  conversation: string;
  from: string;
  video: boolean;
  offer: string;
}

/** A recording in the list of the owner. */
export interface Recording {
  call: string;
  conversation: string;
  conversationKind: "direct" | "group" | "channel";
  conversationName: string | null;
  way: "direct" | "server";
  video: boolean;
  startedBy: string;
  people: string[];
  startedAt: Time;
  endedAt: Time | null;
  seconds: number;
  status: "active" | "ready" | "failed" | "expired";
  size: number | null;
  type: string | null;
}

/** Who did something with a recording. */
export interface RecordingAccess {
  call: string;
  by: string;
  byName: string;
  as: "owner" | "operator";
  did: "play" | "download" | "delete";
  at: Time;
}

/** A push message that arrived in a browser. */
export interface PushMessage {
  title: string;
  body: string;
  conversation: string;
}

/** An email that arrived. */
export interface Email {
  subject: string;
  text: string;
  /** The secret in the link, or the whole link when there is no secret. */
  link: string;
}

/** Everything that a device is told while it is connected. */
export type Heard =
  | { type: "message"; message: Message }
  | { type: "message-changed"; message: Message }
  | {
      type: "receipt";
      conversation: string;
      person: string;
      delivered: number;
      read: number;
    }
  | { type: "conversation"; conversation: Conversation }
  | { type: "conversation-gone"; conversation: string }
  | { type: "typing"; conversation: string; person: string; typing: boolean }
  | { type: "nudge"; conversation: string; from: string }
  | { type: "presence"; person: string; online: boolean; lastSeen: Time | null }
  | {
      type: "ringing";
      call: string;
      conversation: string;
      from: string;
      video: boolean;
      offer: string;
      way: "direct" | "server";
      recorded: boolean;
    }
  | { type: "answered"; call: string; answer: string }
  | { type: "route"; call: string; route: string }
  | {
      type: "call-ended";
      call: string;
      reason: EndReason;
      conversation?: string;
    }
  | {
      type: "call-started";
      call: string;
      conversation: string;
      startedBy: string;
      video: boolean;
      recorded: boolean;
    }
  | {
      type: "call-people";
      call: string;
      conversation: string;
      people: string[];
    }
  | { type: "recording"; call: string; active: boolean }
  | { type: "screen"; call: string; person: string; sharing: boolean }
  | { type: "recording-failed"; call: string; conversation: string }
  | { type: "recording-notice"; recording: boolean; changedAt: Time }
  | {
      type: "signed-out";
      why: "one-device" | "revoked" | "blocked" | "suspended" | "by-admin";
    }
  | { type: "settings-changed"; organization: string };

/** Why a call ended. */
export type EndReason =
  | "ended"
  | "rejected"
  | "busy"
  | "no-answer"
  | "answered-elsewhere"
  | "failed"
  | "ended-for-all"
  | "removed";

/** One kind of thing that a device hears. */
export type HeardOf<T extends Heard["type"]> = Extract<Heard, { type: T }>;
