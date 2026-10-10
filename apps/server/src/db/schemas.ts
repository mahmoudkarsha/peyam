import { Schema, type InferSchemaType, type HydratedDocument } from 'mongoose';
import {
  CONVERSATION_ROLES,
  CONVERSATION_TYPES,
  DEFAULT_ORG_SETTINGS,
  MESSAGE_TYPES,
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
      enum: ['message', 'avatar', 'conversation-avatar'],
      default: 'message',
    },
    /** conversations whose members may download it (set when attached to a message) */
    conversationIds: { type: [String], default: [] },
  },
  opts,
);
FileSchema.index({ orgId: 1, uploaderId: 1, createdAt: -1 });
export type FileDoc = HydratedDocument<InferSchemaType<typeof FileSchema>>;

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
];
