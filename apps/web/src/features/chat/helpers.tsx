import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import type { CallSummary, ConversationDto, MemberProfile, MessageDto } from '@messenger/shared';

type T = (k: string, o?: Record<string, unknown>) => string;

export function peerId(c: ConversationDto, me: string | null): string | null {
  if (c.type !== 'direct') return null;
  return c.members.find((m) => m.userId !== me)?.userId ?? null;
}

export function conversationTitle(
  c: ConversationDto,
  me: string | null,
  members: Record<string, MemberProfile>,
  t: (k: string) => string,
): string {
  if (c.type === 'direct') {
    const p = peerId(c, me);
    return (p && members[p]?.name) || t('chat.unknownUser');
  }
  return c.name ?? t('chat.untitled');
}

export function conversationAvatar(c: ConversationDto, me: string | null, members: Record<string, MemberProfile>) {
  if (c.type === 'direct') {
    const p = peerId(c, me);
    return p ? (members[p]?.image ?? null) : null;
  }
  return c.avatarFileId ? `/api/files/${c.avatarFileId}` : null;
}

export function listTime(iso: string | null): string {
  if (!iso) return '';
  const d = dayjs(iso);
  if (d.isSame(dayjs(), 'day')) return d.format('HH:mm');
  if (d.isAfter(dayjs().subtract(6, 'day'))) return d.format('ddd');
  return d.format('DD/MM/YY');
}

export function dayLabel(iso: string, t: (k: string) => string): string {
  const d = dayjs(iso);
  if (d.isSame(dayjs(), 'day')) return t('time.today');
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return t('time.yesterday');
  return d.format('dddd, D MMMM YYYY');
}

export function lastSeenLabel(iso: string | null, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (!iso) return t('presence.offline');
  return t('presence.lastSeen', { time: dayjs(iso).fromNow() });
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** "3 minutes 20 seconds", at most two units (plural forms per locale). */
export function formatDuration(totalSec: number, t: T): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return [t('units.hours', { count: h }), m ? t('units.minutes', { count: m }) : ''].filter(Boolean).join(' ');
  if (m > 0) return [t('units.minutes', { count: m }), s ? t('units.seconds', { count: s }) : ''].filter(Boolean).join(' ');
  return t('units.seconds', { count: s });
}

/** Text of a `call` message: "Missed video call", "Voice call · 2 minutes". Never mentions where a recording is. */
export function callLabel(call: CallSummary, isMe: boolean, t: T): string {
  if (call.status === 'missed') {
    if (isMe) return t(call.video ? 'call.log.noAnswerVideo' : 'call.log.noAnswerVoice');
    return t(call.video ? 'call.log.missedVideo' : 'call.log.missedVoice');
  }
  return `${t(call.video ? 'call.log.video' : 'call.log.voice')} · ${formatDuration(call.durationSec, t)}`;
}

export function messagePreview(m: MessageDto | null, t: T, me?: string | null): string {
  if (!m) return '';
  if (m.deletedAt) return t('message.deleted');
  switch (m.type) {
    case 'text':
      return m.text ?? '';
    case 'like':
      return '👍';
    case 'image':
      return `🖼 ${t('message.photo')}`;
    case 'voice':
    case 'audio':
      return `🎤 ${t('message.voice')}`;
    case 'video':
      return `🎬 ${t('message.video')}`;
    case 'system':
      return m.text ?? '';
    case 'call':
      return m.call ? `📞 ${callLabel(m.call, m.senderId === me, t)}` : `📞 ${t('call.title')}`;
    default:
      return `📎 ${m.file?.name ?? t('message.file')}`;
  }
}

/** Renders text with clickable http(s) links; everything else stays plain text (no HTML). */
export function linkify(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\bhttps?:\/\/[^\s<>"']+/gi;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = re.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const url = match[0].replace(/[.,;:!?)]+$/, '');
    parts.push(
      <a key={i++} href={url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2 hover:opacity-80">
        {url}
      </a>,
    );
    last = match.index + url.length;
    re.lastIndex = last;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function messageTypeForMime(mime: string): MessageDto['type'] {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'file';
}
