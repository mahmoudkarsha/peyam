import { z } from 'zod';

export const CONVERSATION_TYPES = ['direct', 'group', 'channel'] as const;
export const ConversationType = z.enum(CONVERSATION_TYPES);
export type ConversationType = z.infer<typeof ConversationType>;

export const CONVERSATION_ROLES = ['admin', 'member'] as const;
export const ConversationRole = z.enum(CONVERSATION_ROLES);
export type ConversationRole = z.infer<typeof ConversationRole>;

export const MESSAGE_TYPES = ['text', 'file', 'image', 'audio', 'voice', 'video', 'like', 'system'] as const;
export const MessageType = z.enum(MESSAGE_TYPES);
export type MessageType = z.infer<typeof MessageType>;

/** Org-level roles (Better Auth organization plugin). */
export const ORG_ROLES = ['owner', 'admin', 'member'] as const;
export const OrgRole = z.enum(ORG_ROLES);
export type OrgRole = z.infer<typeof OrgRole>;

export const LOCALES = ['ku', 'ar', 'tr', 'en'] as const;
export const Locale = z.enum(LOCALES);
export type Locale = z.infer<typeof Locale>;
export const RTL_LOCALES: readonly Locale[] = ['ar'];

/** File types accepted for upload (checked by magic bytes on the server). */
export const ALLOWED_FILE_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'gif', 'webp',
  'pdf', 'txt',
  'mp4', 'webm', 'mov',
  'mp3', 'ogg', 'oga', 'm4a', 'wav',
  'xls', 'xlsx', 'doc', 'docx', 'ppt', 'pptx',
  'zip', 'rar', '7z',
] as const;
