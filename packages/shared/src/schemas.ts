import { z } from 'zod';
import { CallMode, ConversationRole, ConversationType, MessageType } from './enums.js';

const id = z.string().min(1).max(64);
const isoDate = z.string();

// ---------------------------------------------------------------------------
// Org / membership
// ---------------------------------------------------------------------------

export const OrgSettings = z.object({
  singleDevice: z.boolean().default(false),
  maxUploadMB: z.number().int().min(1).max(2048).default(100),
  allowCalls: z.boolean().default(true),
  allowVideo: z.boolean().default(true),
  allowGroupCalls: z.boolean().default(true),
  allowScreenShare: z.boolean().default(true),
  maxCallParticipants: z.number().int().min(2).max(200).default(50),
  /** Every call is recorded (and so routed through the SFU). Only the org owner or the platform admin changes it. */
  recordCalls: z.boolean().default(false),
  /** Set by the server whenever recordCalls changes; drives the member alert. */
  recordCallsChangedAt: z.string().nullable().default(null),
  /** null = keep recordings forever. Owner only. */
  recordingRetentionDays: z.number().int().min(1).max(3650).nullable().default(null),
});
export type OrgSettings = z.infer<typeof OrgSettings>;
export const DEFAULT_ORG_SETTINGS: OrgSettings = OrgSettings.parse({});

/** Settings only the org owner (or the platform admin) may change. */
export const OWNER_ONLY_SETTINGS = ['recordCalls', 'recordingRetentionDays'] as const;

export const UpdateOrgSettingsBody = OrgSettings.omit({ recordCallsChangedAt: true }).partial();
export type UpdateOrgSettingsBody = z.infer<typeof UpdateOrgSettingsBody>;

export const Handle = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[\p{L}\p{N}._-]+$/u, 'handle may contain letters, digits, dot, underscore, dash');

export const MemberProfile = z.object({
  userId: id,
  memberId: id,
  name: z.string(),
  email: z.string().optional(),
  image: z.string().nullable().optional(),
  handle: z.string().nullable(),
  bio: z.string().nullable(),
  role: z.string(),
});
export type MemberProfile = z.infer<typeof MemberProfile>;

export const UpdateMyProfileBody = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(280).optional(),
});
export type UpdateMyProfileBody = z.infer<typeof UpdateMyProfileBody>;

export const UpdateMemberBody = z.object({
  handle: Handle.optional(),
  role: z.string().min(1).max(32).optional(),
});
export type UpdateMemberBody = z.infer<typeof UpdateMemberBody>;

// ---------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------

export const FileRef = z.object({
  fileId: id,
  name: z.string(),
  mime: z.string(),
  size: z.number().int().nonnegative(),
});
export type FileRef = z.infer<typeof FileRef>;

/** Payload of a `call` message: the conversation's call log entry. Never links to a recording. */
export const CallSummary = z.object({
  callId: id,
  mode: CallMode,
  video: z.boolean(),
  status: z.enum(['missed', 'ended']),
  durationSec: z.number().int().nonnegative(),
  recorded: z.boolean(),
});
export type CallSummary = z.infer<typeof CallSummary>;

export const MessageDto = z.object({
  id,
  uid: z.string(),
  conversationId: id,
  seq: z.number().int(),
  senderId: id,
  type: MessageType,
  text: z.string().nullable(),
  file: FileRef.nullable(),
  /** Set only on `call` messages. */
  call: CallSummary.nullable().optional(),
  replyTo: z
    .object({ id, senderId: id, type: MessageType, text: z.string().nullable() })
    .nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
  editedAt: isoDate.nullable(),
  deletedAt: isoDate.nullable(),
});
export type MessageDto = z.infer<typeof MessageDto>;

export const ConversationMemberDto = z.object({
  userId: id,
  role: ConversationRole,
  deliveredSeq: z.number().int(),
  readSeq: z.number().int(),
});
export type ConversationMemberDto = z.infer<typeof ConversationMemberDto>;

export const ConversationDto = z.object({
  id,
  type: ConversationType,
  name: z.string().nullable(),
  avatarFileId: z.string().nullable(),
  createdBy: id,
  lastSeq: z.number().int(),
  lastMessage: MessageDto.nullable(),
  lastMessageAt: isoDate.nullable(),
  /** Present for the requesting user only. */
  myRole: ConversationRole,
  unreadCount: z.number().int(),
  members: z.array(ConversationMemberDto),
  memberCount: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export type ConversationDto = z.infer<typeof ConversationDto>;

export const CreateDirectBody = z.object({ userId: id });
export type CreateDirectBody = z.infer<typeof CreateDirectBody>;

export const CreateGroupBody = z.object({
  type: z.enum(['group', 'channel']),
  name: z.string().trim().min(1).max(80),
  memberIds: z.array(id).max(1000).default([]),
});
export type CreateGroupBody = z.infer<typeof CreateGroupBody>;

export const UpdateConversationBody = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  avatarFileId: id.nullable().optional(),
});
export type UpdateConversationBody = z.infer<typeof UpdateConversationBody>;

export const AddMembersBody = z.object({ userIds: z.array(id).min(1).max(1000) });
export type AddMembersBody = z.infer<typeof AddMembersBody>;

export const SetMemberRoleBody = z.object({ role: ConversationRole });
export type SetMemberRoleBody = z.infer<typeof SetMemberRoleBody>;

export const MessagesQuery = z.object({
  /** Load older messages: seq strictly less than this. */
  beforeSeq: z.coerce.number().int().optional(),
  /** Incremental sync: messages created/edited/deleted after this ISO timestamp. */
  updatedSince: isoDate.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export type MessagesQuery = z.infer<typeof MessagesQuery>;

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export const CreateUploadBody = z.object({
  name: z.string().min(1).max(255),
  mime: z.string().min(1).max(255),
  size: z.number().int().positive(),
  purpose: z.enum(['message', 'avatar', 'conversation-avatar']).default('message'),
});
export type CreateUploadBody = z.infer<typeof CreateUploadBody>;

export const CreateUploadResponse = z.object({
  fileId: id,
  uploadUrl: z.string(),
  headers: z.record(z.string(), z.string()),
});
export type CreateUploadResponse = z.infer<typeof CreateUploadResponse>;

export const FileDto = FileRef.extend({ status: z.enum(['pending', 'ready']) });
export type FileDto = z.infer<typeof FileDto>;

// ---------------------------------------------------------------------------
// Contacts / calls / push
// ---------------------------------------------------------------------------

export const VerifyContactQuery = z.object({ handle: z.string().trim().min(1).max(64) });
export type VerifyContactQuery = z.infer<typeof VerifyContactQuery>;

export const TurnCredentials = z.object({
  iceServers: z.array(
    z.object({
      urls: z.union([z.string(), z.array(z.string())]),
      username: z.string().optional(),
      credential: z.string().optional(),
    }),
  ),
  ttlSeconds: z.number().int(),
});
export type TurnCredentials = z.infer<typeof TurnCredentials>;

export const PushSubscriptionBody = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string(), auth: z.string() }),
});
export type PushSubscriptionBody = z.infer<typeof PushSubscriptionBody>;

export const RegisterDeviceBody = z.object({
  token: z.string().min(10).max(4096),
  platform: z.enum(['android', 'ios']),
});
export type RegisterDeviceBody = z.infer<typeof RegisterDeviceBody>;

export const SfuJoinInfo = z.object({
  /** LiveKit signaling URL the client connects to. */
  url: z.string(),
  /** Short-lived LiveKit access token (join within ~10 minutes). */
  token: z.string(),
});
export type SfuJoinInfo = z.infer<typeof SfuJoinInfo>;

/** Result of call:start / call:join. `sfu` is set when mode is 'sfu'. */
export const CallJoinResponse = z.object({
  /** Empty for a p2p start: the call id comes from call:invite. */
  callId: z.string(),
  conversationId: id,
  mode: CallMode,
  video: z.boolean(),
  /** The call is recorded: show the notice before publishing media. */
  recorded: z.boolean(),
  sfu: SfuJoinInfo.nullable(),
});
export type CallJoinResponse = z.infer<typeof CallJoinResponse>;

/** An SFU call in progress in one of the caller's conversations (drives the "Join" banner). */
export const ActiveCallDto = z.object({
  callId: id,
  conversationId: id,
  startedBy: id,
  video: z.boolean(),
  recorded: z.boolean(),
  participantIds: z.array(id),
  screenSharerId: id.nullable(),
  startedAt: isoDate,
});
export type ActiveCallDto = z.infer<typeof ActiveCallDto>;

// ---------------------------------------------------------------------------
// Call recordings (org owner in /admin, platform admin in /platform)
// ---------------------------------------------------------------------------

export const RECORDING_STATUSES = ['active', 'ready', 'failed', 'expired'] as const;
export const RecordingStatus = z.enum(RECORDING_STATUSES);
export type RecordingStatus = z.infer<typeof RecordingStatus>;

export const RecordingDto = z.object({
  callId: id,
  conversationId: id,
  conversationType: ConversationType,
  /** Group name; null for direct calls (show the participants instead). */
  conversationName: z.string().nullable(),
  mode: CallMode,
  video: z.boolean(),
  startedBy: id,
  participantIds: z.array(id),
  startedAt: isoDate,
  endedAt: isoDate.nullable(),
  durationSec: z.number().int().nonnegative(),
  status: RecordingStatus,
  size: z.number().int().nonnegative().nullable(),
  mime: z.string().nullable(),
});
export type RecordingDto = z.infer<typeof RecordingDto>;

export const RecordingsQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  conversationId: id.optional(),
  userId: id.optional(),
  /** Paging: recordings that started before this ISO time. */
  before: isoDate.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export type RecordingsQuery = z.infer<typeof RecordingsQuery>;

export const RecordingsPage = z.object({
  items: z.array(RecordingDto),
  nextBefore: isoDate.nullable(),
});
export type RecordingsPage = z.infer<typeof RecordingsPage>;

export const RecordingAccessDto = z.object({
  callId: id,
  actorId: id,
  actorName: z.string(),
  actorKind: z.enum(['owner', 'platform-admin']),
  action: z.enum(['play', 'download', 'delete']),
  at: isoDate,
});
export type RecordingAccessDto = z.infer<typeof RecordingAccessDto>;

/** Non-null in GET /api/me (active org) until the member acknowledges the current recording setting. */
export const RecordingNotice = z.object({
  recordCalls: z.boolean(),
  changedAt: isoDate,
});
export type RecordingNotice = z.infer<typeof RecordingNotice>;

export const AckRecordingNoticeBody = z.object({ changedAt: isoDate });
export type AckRecordingNoticeBody = z.infer<typeof AckRecordingNoticeBody>;

// ---------------------------------------------------------------------------
// Platform admin
// ---------------------------------------------------------------------------

export const CreateOrgBody = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .regex(/^[a-z0-9-]+$/),
  ownerEmail: z.string().email(),
  ownerName: z.string().trim().min(1).max(80),
});
export type CreateOrgBody = z.infer<typeof CreateOrgBody>;

export const OrgSummary = z.object({
  id,
  name: z.string(),
  slug: z.string(),
  suspended: z.boolean(),
  settings: OrgSettings,
  memberCount: z.number().int(),
  createdAt: isoDate,
});
export type OrgSummary = z.infer<typeof OrgSummary>;

export const AcceptInviteNewUserBody = z.object({
  name: z.string().trim().min(1).max(80),
  password: z.string().min(8).max(128),
});
export type AcceptInviteNewUserBody = z.infer<typeof AcceptInviteNewUserBody>;

export const InvitationInfo = z.object({
  id,
  email: z.string(),
  orgName: z.string(),
  role: z.string(),
  status: z.string(),
  expiresAt: isoDate,
  userExists: z.boolean(),
});
export type InvitationInfo = z.infer<typeof InvitationInfo>;
