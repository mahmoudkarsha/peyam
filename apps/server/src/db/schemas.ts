import { Schema, type InferSchemaType, type HydratedDocument } from 'mongoose';
import {
  CALL_MODES,
  CONVERSATION_ROLES,
  CONVERSATION_TYPES,
  DEFAULT_ORG_SETTINGS,
  MESSAGE_TYPES,
  RECORDING_STATUSES,
} from '@messenger/shared';

/**
 * App data models. Every collection carries `orgId` and every index starts with it
 * (tenant isolation + future shard key). User/org/member/session documents themselves
 * are owned by Better Auth (collections: user, session, account, verification,
 * organization, member, invitation).
 */

const opts = { timestamps: true, versionKey: false } as const;

// --- Org settings (one per organization) -----------------------------------
export const OrgSettingsSchema = new Schema(
  {
    orgId: { type: String, required: true, unique: true },
    singleDevice: { type: Boolean, default: DEFAULT_ORG_SETTINGS.singleDevice },
    maxUploadMB: { type: Number, default: DEFAULT_ORG_SETTINGS.maxUploadMB },
    allowCalls: { type: Boolean, default: DEFAULT_ORG_SETTINGS.allowCalls },
    allowVideo: { type: Boolean, default: DEFAULT_ORG_SETTINGS.allowVideo },
    allowGroupCalls: { type: Boolean, default: DEFAULT_ORG_SETTINGS.allowGroupCalls },
    allowScreenShare: { type: Boolean, default: DEFAULT_ORG_SETTINGS.allowScreenShare },
    maxCallParticipants: { type: Number, default: DEFAULT_ORG_SETTINGS.maxCallParticipants },
    recordCalls: { type: Boolean, default: DEFAULT_ORG_SETTINGS.recordCalls },
    recordCallsChangedAt: { type: Date, default: null },
    recordingRetentionDays: { type: Number, default: null },
    suspended: { type: Boolean, default: false },
  },
  opts,
);
export type OrgSettingsDoc = HydratedDocument<InferSchemaType<typeof OrgSettingsSchema>>;

// --- Member profile (per org membership) ------------------------------------
export const MemberProfileSchema = new Schema(
  {
    orgId: { type: String, required: true },
    userId: { type: String, required: true },
    handle: { type: String, default: null },
    /** lower-cased handle for case-insensitive uniqueness */
    handleKey: { type: String, default: null },
    bio: { type: String, default: null },
    canCreateGroups: { type: Boolean, default: false },
    lastSeen: { type: Date, default: null },
    /** recordCallsChangedAt the member last acknowledged (recording notice) */
    recordingNoticeAckAt: { type: Date, default: null },
  },
  opts,
);
MemberProfileSchema.index({ orgId: 1, userId: 1 }, { unique: true });
MemberProfileSchema.index(
  { orgId: 1, handleKey: 1 },
  { unique: true, partialFilterExpression: { handleKey: { $type: 'string' } } },
);
export type MemberProfileDoc = HydratedDocument<InferSchemaType<typeof MemberProfileSchema>>;

// --- Conversations -----------------------------------------------------------
export const ConversationSchema = new Schema(
  {
    orgId: { type: String, required: true },
    type: { type: String, enum: CONVERSATION_TYPES, required: true },
    name: { type: String, default: null },
    avatarFileId: { type: String, default: null },
    createdBy: { type: String, required: true },
    /** direct only: sorted "<userA>:<userB>" */
    directKey: { type: String, default: null },
    lastSeq: { type: Number, default: 0 },
    lastMessageId: { type: String, default: null },
    lastMessageAt: { type: Date, default: null },
    memberCount: { type: Number, default: 0 },
  },
  opts,
);
ConversationSchema.index(
  { orgId: 1, directKey: 1 },
  { unique: true, partialFilterExpression: { directKey: { $type: 'string' } } },
);
export type ConversationDoc = HydratedDocument<InferSchemaType<typeof ConversationSchema>>;

export const ConversationMemberSchema = new Schema(
  {
    orgId: { type: String, required: true },
    conversationId: { type: String, required: true },
    userId: { type: String, required: true },
    role: { type: String, enum: CONVERSATION_ROLES, default: 'member' },
    /** receipt watermarks (highest seq delivered to / read by this member) */
    deliveredSeq: { type: Number, default: 0 },
    readSeq: { type: Number, default: 0 },
    /** seq at which the member joined; earlier history is hidden */
    joinedSeq: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: null },
  },
  opts,
);
ConversationMemberSchema.index({ orgId: 1, conversationId: 1, userId: 1 }, { unique: true });
ConversationMemberSchema.index({ orgId: 1, userId: 1, lastMessageAt: -1 });
export type ConversationMemberDoc = HydratedDocument<
  InferSchemaType<typeof ConversationMemberSchema>
>;

// --- Messages ----------------------------------------------------------------
const FileRefSchema = new Schema(
  { fileId: String, name: String, mime: String, size: Number },
  { _id: false },
);

/** Payload of `call` messages (CallSummary in shared). */
const CallSummarySchema = new Schema(
  {
    callId: String,
    mode: { type: String, enum: CALL_MODES },
    video: Boolean,
    status: { type: String, enum: ['missed', 'ended'] },
    durationSec: Number,
    recorded: Boolean,
  },
  { _id: false },
);

export const MessageSchema = new Schema(
  {
    orgId: { type: String, required: true },
    conversationId: { type: String, required: true },
    seq: { type: Number, required: true },
    /** client-generated id, makes retries idempotent across replicas */
    uid: { type: String, required: true },
    senderId: { type: String, required: true },
    type: { type: String, enum: MESSAGE_TYPES, required: true },
    text: { type: String, default: null },
    file: { type: FileRefSchema, default: null },
    call: { type: CallSummarySchema, default: null },
    replyToId: { type: String, default: null },
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  opts,
);
MessageSchema.index({ orgId: 1, uid: 1 }, { unique: true });
MessageSchema.index({ orgId: 1, conversationId: 1, seq: -1 }, { unique: true });
MessageSchema.index({ orgId: 1, conversationId: 1, updatedAt: 1 });
export type MessageDoc = HydratedDocument<InferSchemaType<typeof MessageSchema>>;

// --- Files -------------------------------------------------------------------
export const FileSchema = new Schema(
  {
    orgId: { type: String, required: true },
    uploaderId: { type: String, required: true },
    key: { type: String, required: true },
    name: { type: String, required: true },
    mime: { type: String, required: true },
    ext: { type: String, required: true },
    size: { type: Number, required: true },
    purpose: {
      type: String,
      // 'recording': call recordings, served only by the recordings routes (owner / platform admin)
      enum: ['message', 'avatar', 'conversation-avatar', 'recording'],
      default: 'message',
    },
    /** conversations whose members may download it (set when attached to a message) */
    conversationIds: { type: [String], default: [] },
  },
  opts,
);
FileSchema.index({ orgId: 1, uploaderId: 1, createdAt: -1 });
export type FileDoc = HydratedDocument<InferSchemaType<typeof FileSchema>>;

// --- Calls (history, moderation audit, recordings) ----------------------------
const CallParticipantSchema = new Schema(
  { userId: String, joinedAt: Date, leftAt: { type: Date, default: null } },
  { _id: false },
);
const CallScreenShareSchema = new Schema(
  { userId: String, startedAt: Date, endedAt: { type: Date, default: null } },
  { _id: false },
);
const CallModerationSchema = new Schema(
  { actorId: String, action: String, targetId: { type: String, default: null }, at: Date },
  { _id: false },
);
const CallRecordingSchema = new Schema(
  {
    egressId: { type: String, default: null },
    fileId: { type: String, default: null },
    key: { type: String, default: null },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    status: { type: String, enum: RECORDING_STATUSES, default: 'active' },
    size: { type: Number, default: null },
    durationSec: { type: Number, default: null },
    error: { type: String, default: null },
  },
  { _id: false },
);

export const CallSchema = new Schema(
  {
    /** callId (UUID); also used in the LiveKit room name org_{orgId}_call_{callId} */
    _id: { type: String, required: true },
    orgId: { type: String, required: true },
    conversationId: { type: String, required: true },
    conversationType: { type: String, enum: CONVERSATION_TYPES, required: true },
    mode: { type: String, enum: CALL_MODES, required: true },
    video: { type: Boolean, default: false },
    startedBy: { type: String, required: true },
    status: { type: String, enum: ['ringing', 'active', 'ended'], default: 'ringing' },
    /** the org recorded calls when this call started */
    recorded: { type: Boolean, default: false },
    participants: { type: [CallParticipantSchema], default: [] },
    screenShares: { type: [CallScreenShareSchema], default: [] },
    startedAt: { type: Date, required: true },
    answeredAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    endReason: { type: String, default: null },
    moderation: { type: [CallModerationSchema], default: [] },
    recording: { type: CallRecordingSchema, default: null },
  },
  opts,
);
CallSchema.index({ orgId: 1, startedAt: -1 });
CallSchema.index({ orgId: 1, conversationId: 1, startedAt: -1 });
CallSchema.index({ orgId: 1, 'recording.egressId': 1 });
export type CallDoc = HydratedDocument<InferSchemaType<typeof CallSchema>>;

/** Audit of every playback, download and deletion of a recording. */
export const RecordingAccessSchema = new Schema(
  {
    orgId: { type: String, required: true },
    callId: { type: String, required: true },
    actorId: { type: String, required: true },
    actorKind: { type: String, enum: ['owner', 'platform-admin'], required: true },
    action: { type: String, enum: ['play', 'download', 'delete'], required: true },
    at: { type: Date, required: true },
  },
  { versionKey: false },
);
RecordingAccessSchema.index({ orgId: 1, at: -1 });
RecordingAccessSchema.index({ orgId: 1, callId: 1, at: -1 });
export type RecordingAccessDoc = HydratedDocument<InferSchemaType<typeof RecordingAccessSchema>>;

// --- Web Push subscriptions ---------------------------------------------------
export const PushSubscriptionSchema = new Schema(
  {
    userId: { type: String, required: true },
    endpoint: { type: String, required: true, unique: true },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
  opts,
);
PushSubscriptionSchema.index({ userId: 1 });
export type PushSubscriptionDoc = HydratedDocument<InferSchemaType<typeof PushSubscriptionSchema>>;

// --- Mobile device tokens (FCM) ---------------------------------------------
export const DeviceTokenSchema = new Schema(
  {
    userId: { type: String, required: true },
    token: { type: String, required: true, unique: true },
    platform: { type: String, enum: ['android', 'ios'], required: true },
  },
  opts,
);
DeviceTokenSchema.index({ userId: 1 });
export type DeviceTokenDoc = HydratedDocument<InferSchemaType<typeof DeviceTokenSchema>>;

// --- Invitation tokens (unguessable links for Better Auth invitations) --------
export const InviteTokenSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    invitationId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
InviteTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
InviteTokenSchema.index({ invitationId: 1 });

export const MODELS = {
  OrgSettings: 'OrgSettings',
  MemberProfile: 'MemberProfile',
  Conversation: 'Conversation',
  ConversationMember: 'ConversationMember',
  Message: 'Message',
  File: 'File',
  PushSubscription: 'PushSubscription',
  DeviceToken: 'DeviceToken',
  InviteToken: 'InviteToken',
  Call: 'Call',
  RecordingAccess: 'RecordingAccess',
} as const;

export const MODEL_DEFINITIONS = [
  { name: MODELS.OrgSettings, schema: OrgSettingsSchema, collection: 'org_settings' },
  { name: MODELS.MemberProfile, schema: MemberProfileSchema, collection: 'member_profiles' },
  { name: MODELS.Conversation, schema: ConversationSchema, collection: 'conversations' },
  {
    name: MODELS.ConversationMember,
    schema: ConversationMemberSchema,
    collection: 'conversation_members',
  },
  { name: MODELS.Message, schema: MessageSchema, collection: 'messages' },
  { name: MODELS.File, schema: FileSchema, collection: 'files' },
  {
    name: MODELS.PushSubscription,
    schema: PushSubscriptionSchema,
    collection: 'push_subscriptions',
  },
  { name: MODELS.DeviceToken, schema: DeviceTokenSchema, collection: 'device_tokens' },
  { name: MODELS.InviteToken, schema: InviteTokenSchema, collection: 'invite_tokens' },
  { name: MODELS.Call, schema: CallSchema, collection: 'calls' },
  { name: MODELS.RecordingAccess, schema: RecordingAccessSchema, collection: 'recording_access' },
];
