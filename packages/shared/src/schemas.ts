import { z } from 'zod';
import { ConversationRole, ConversationType, MessageType } from './enums.js';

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
});
export type OrgSettings = z.infer<typeof OrgSettings>;
export const DEFAULT_ORG_SETTINGS: OrgSettings = OrgSettings.parse({});

export const UpdateOrgSettingsBody = OrgSettings.partial();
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

export const MessageDto = z.object({
  id,
  uid: z.string(),
  conversationId: id,
  seq: z.number().int(),
  senderId: id,
  type: MessageType,
  text: z.string().nullable(),
  file: FileRef.nullable(),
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
