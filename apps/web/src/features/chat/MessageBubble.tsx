import dayjs from 'dayjs';
import {
  AlertCircleIcon,
  CheckCheckIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisVerticalIcon,
  FileIcon,
  PencilIcon,
  PhoneIcon,
  PhoneMissedIcon,
  ReplyIcon,
  Trash2Icon,
  VideoIcon,
} from 'lucide-react';
import { type CSSProperties, memo, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import type { ConversationType, MessageDto } from '@messenger/shared';
import { ConfirmDialog } from '@/components/app/dialogs';
import { hueFor, UserAvatar } from '@/components/app/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fileUrl } from '@/lib/api';
import type { OutboxItem } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { emitWithAck } from '@/lib/socket';
import { useChat } from '@/stores/chat';
import { toast } from '@/stores/toasts';
import { callLabel, fileSize, linkify, messagePreview } from './helpers';
import { DayPill } from './ChatBits';
import { VoicePlayer } from './voice/VoicePlayer';

export type Tick = 'pending' | 'sent' | 'delivered' | 'read';

function Ticks({ tick, className }: { tick: Tick; className?: string }) {
  const { t } = useTranslation();
  if (tick === 'pending') return <ClockIcon data-tick={tick} className={cn('size-3', className)} aria-label={t('message.sending')} />;
  if (tick === 'sent') return <CheckIcon data-tick={tick} className={cn('size-3.5', className)} aria-label={t('message.sent')} />;
  return (
    <CheckCheckIcon
      data-tick={tick}
      className={cn('size-3.5', tick === 'read' && 'text-sky-400 dark:text-sky-300', className)}
      aria-label={tick === 'read' ? t('message.read') : t('message.delivered')}
    />
  );
}

/** Time, "edited" and ticks; `overlay` puts it on a dark pill over media. */
function Meta({
  m,
  tick,
  overlay,
  className,
}: {
  m: { createdAt: string; editedAt?: string | null; deletedAt?: string | null };
  tick?: Tick;
  overlay?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 text-[11px] leading-none whitespace-nowrap tabular-nums',
        overlay ? 'rounded-full bg-black/50 px-1.5 py-1 text-white' : 'opacity-70',
        className,
      )}
    >
      {m.editedAt && !m.deletedAt && <span>{t('message.edited')}</span>}
      <span>{dayjs(m.createdAt).format('HH:mm')}</span>
      {tick && !m.deletedAt && <Ticks tick={tick} />}
    </span>
  );
}

/** Text followed by an invisible copy of the meta, so the real meta can sit in the last line's corner. */
function TextWithMeta({ text, meta }: { text: ReactNode; meta: ReactNode }) {
  return (
    <div className="relative">
      <div className="text-[15px] leading-[1.35] break-words whitespace-pre-wrap">
        {/* dir="auto": an English message in the Arabic UI keeps its punctuation in place. */}
        <span data-testid="message-text" dir="auto">
          {text}
        </span>
        <span className="invisible ms-2 inline-block" aria-hidden>
          {meta}
        </span>
      </div>
      <span className="absolute end-0 bottom-0 translate-y-0.5">{meta}</span>
    </div>
  );
}

function ImageMedia({ m, meta }: { m: MessageDto; meta: ReactNode }) {
  const [zoom, setZoom] = useState(false);
  const url = fileUrl(m.file!.fileId);
  return (
    <>
      <button type="button" className="relative block overflow-hidden rounded-xl" onClick={() => setZoom(true)}>
        <img className="max-h-80 w-full min-w-40 object-cover" src={url} alt={m.file!.name} loading="lazy" />
        {!m.text && <span className="absolute end-1.5 bottom-1.5">{meta}</span>}
      </button>
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="w-auto max-w-[95vw] border-0 bg-transparent p-0 shadow-none ring-0 sm:max-w-[95vw]">
          <DialogTitle className="sr-only">{m.file!.name}</DialogTitle>
          <DialogDescription className="sr-only">{m.file!.name}</DialogDescription>
          <img src={url} alt={m.file!.name} className="max-h-[90dvh] max-w-[95vw] rounded-xl object-contain" />
        </DialogContent>
      </Dialog>
    </>
  );
}

function FileCard({ m, isMe }: { m: MessageDto; isMe: boolean }) {
  const { t } = useTranslation();
  const file = m.file!;
  return (
    <a
      className={cn(
        'flex items-center gap-3 rounded-xl p-2 transition-colors',
        isMe ? 'bg-black/10 hover:bg-black/15' : 'bg-muted hover:bg-muted/70',
      )}
      href={fileUrl(file.fileId)}
      download={file.name}
      data-testid="file-card"
    >
      <span
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-lg',
          isMe ? 'bg-bubble-out-foreground/20' : 'bg-primary/10 text-primary',
        )}
      >
        <FileIcon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{file.name}</span>
        <span className="block text-xs opacity-70">{fileSize(file.size)}</span>
      </span>
      <DownloadIcon className="size-4 shrink-0 opacity-70" aria-label={t('message.download')} />
    </a>
  );
}

interface BubbleProps {
  m: MessageDto;
  conversationType: ConversationType;
  isMe: boolean;
  canModerate: boolean;
  grouped: boolean;
  tick?: Tick;
  onReply: (m: MessageDto) => void;
  onEdit: (m: MessageDto) => void;
  onJump: (id: string) => void;
}

export const MessageBubble = memo(function MessageBubble({
  m,
  conversationType,
  isMe,
  canModerate,
  grouped,
  tick,
  onReply,
  onEdit,
  onJump,
}: BubbleProps) {
  const { t } = useTranslation();
  const sender = useChat((s) => s.members[m.senderId]);
  const replySender = useChat((s) => (m.replyTo ? s.members[m.replyTo.senderId] : undefined));
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (m.type === 'system') {
    return (
      <div data-mid={m.id} data-testid="system-message">
        <DayPill>{m.text}</DayPill>
      </div>
    );
  }
  if (m.type === 'call') {
    const call = m.call;
    const missed = call?.status === 'missed';
    const CallIcon = missed ? PhoneMissedIcon : call?.video ? VideoIcon : PhoneIcon;
    return (
      <div className="my-2 flex justify-center" data-mid={m.id} data-testid="call-log" data-call-status={call?.status}>
        <span
          className={cn(
            'inline-flex items-center gap-2 rounded-full border bg-background/90 px-3 py-1.5 text-xs font-medium shadow-xs backdrop-blur',
            missed ? 'text-destructive' : 'text-foreground',
          )}
        >
          <CallIcon className="size-3.5" />
          <span>{call ? callLabel(call, isMe, t) : t('call.title')}</span>
          {call?.recorded && (
            <Badge variant="outline" className="h-4 border-warning/50 px-1.5 text-[10px] text-warning" data-testid="call-log-recorded">
              {t('call.log.recorded')}
            </Badge>
          )}
          <span className="text-muted-foreground tabular-nums">{dayjs(m.createdAt).format('HH:mm')}</span>
        </span>
      </div>
    );
  }

  const deleted = Boolean(m.deletedAt);
  const showSender = !isMe && !grouped && conversationType !== 'direct';
  const showAvatar = !isMe && conversationType !== 'direct';
  const isVoice = !deleted && m.file && (m.type === 'voice' || m.type === 'audio');
  const isImage = !deleted && m.file && m.type === 'image';
  const isVideo = !deleted && m.file && m.type === 'video';
  const isFile = !deleted && m.file && !isVoice && !isImage && !isVideo;
  const isLike = !deleted && m.type === 'like';
  const mediaOnly = (isImage || isVideo) && !m.text && !m.replyTo;

  const remove = async () => {
    try {
      await emitWithAck('message:delete', { messageId: m.id });
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  const meta = <Meta m={m} tick={tick} />;

  let body: ReactNode;
  if (deleted) {
    body = <TextWithMeta text={<span className="italic opacity-80">{t('message.deleted')}</span>} meta={meta} />;
  } else if (isLike) {
    body = (
      <div className="flex flex-col items-end gap-1">
        <span className="text-5xl leading-none" role="img" aria-label="👍">
          👍
        </span>
        <Meta m={m} tick={tick} className="rounded-full bg-background/80 px-1.5 py-1 text-muted-foreground opacity-100" />
      </div>
    );
  } else {
    body = (
      <>
        {isImage && <ImageMedia m={m} meta={<Meta m={m} tick={tick} overlay />} />}
        {isVideo && (
          <div className="relative">
            <video className="max-h-80 w-full rounded-xl" src={fileUrl(m.file!.fileId)} controls preload="metadata" />
          </div>
        )}
        {isVoice && (
          <div className="flex flex-col gap-0.5 py-0.5">
            <VoicePlayer id={m.id} source={{ src: fileUrl(m.file!.fileId) }} tone={isMe ? 'out' : 'in'} />
            <div className="flex justify-end">{meta}</div>
          </div>
        )}
        {isFile && <FileCard m={m} isMe={isMe} />}
        {m.text ? (
          <div className={cn((isImage || isVideo || isFile) && 'px-2 pt-1.5 pb-1')}>
            <TextWithMeta text={linkify(m.text)} meta={meta} />
          </div>
        ) : (
          (isFile || (isVideo && !mediaOnly)) && <div className="mt-1 flex justify-end px-1">{meta}</div>
        )}
        {isVideo && mediaOnly && <div className="mt-1 flex justify-end px-1">{meta}</div>}
      </>
    );
  }

  return (
    <div
      className={cn('group/msg flex items-end gap-2', isMe && 'flex-row-reverse', grouped ? 'mt-0.5' : 'mt-3')}
      data-mid={m.id}
      data-testid="message"
      data-me={isMe || undefined}
    >
      {showAvatar &&
        (grouped ? (
          <div className="w-8 shrink-0" />
        ) : (
          <UserAvatar name={sender?.name ?? '?'} src={sender?.image} seed={m.senderId} size={32} />
        ))}
      <div
        className={cn(
          'relative max-w-[min(80%,34rem)] min-w-0',
          isLike
            ? ''
            : cn(
                'rounded-2xl',
                mediaOnly || isImage ? 'p-1' : isVoice ? 'px-2.5 py-2' : 'px-3 py-1.5',
                isMe
                  ? 'bg-bubble-out text-bubble-out-foreground'
                  : 'bg-bubble-in text-bubble-in-foreground shadow-xs ring-1 ring-border/70',
                !grouped && (isMe ? 'rounded-se-md' : 'rounded-ss-md'),
                deleted && 'bg-transparent text-muted-foreground shadow-none ring-1 ring-border ring-dashed',
              ),
        )}
        data-testid="bubble"
      >
        {showSender && (
          <div
            className={cn(
              'mb-0.5 truncate text-[13px] font-semibold text-[oklch(0.52_0.15_var(--h))] dark:text-[oklch(0.78_0.12_var(--h))]',
              (isImage || isVideo) && 'px-2 pt-1',
            )}
            style={{ '--h': hueFor(m.senderId) } as CSSProperties}
            data-testid="message-sender"
          >
            {sender?.name ?? t('chat.unknownUser')}
          </div>
        )}
        {m.replyTo && !deleted && (
          <button
            type="button"
            className={cn(
              'mb-1 block w-full min-w-32 rounded-lg border-s-[3px] px-2 py-1 text-start text-[13px] transition-colors',
              isMe ? 'border-bubble-out-foreground/70 bg-black/15 hover:bg-black/20' : 'border-primary bg-primary/8 hover:bg-primary/12',
              (isImage || isVideo) && 'mx-1 mt-1 w-[calc(100%-0.5rem)]',
            )}
            onClick={() => onJump(m.replyTo!.id)}
            data-testid="reply-quote"
          >
            <span className={cn('block truncate font-semibold', !isMe && 'text-primary')}>{replySender?.name ?? ''}</span>
            <span className="block truncate opacity-80" dir={m.replyTo.text ? 'auto' : undefined}>
              {m.replyTo.text ?? messagePreview({ ...m, ...m.replyTo, file: null, deletedAt: null } as MessageDto, t)}
            </span>
          </button>
        )}
        {body}
      </div>
      {!deleted && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="mb-1 shrink-0 rounded-full text-muted-foreground opacity-0 transition-opacity group-hover/msg:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-60"
              aria-label={t('message.actions')}
              data-testid="message-actions"
            >
              <EllipsisVerticalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={isMe ? 'end' : 'start'} className="w-44">
            {conversationType !== 'channel' && (
              <DropdownMenuItem onSelect={() => onReply(m)}>
                <ReplyIcon /> {t('message.reply')}
              </DropdownMenuItem>
            )}
            {m.text && (
              <DropdownMenuItem
                onSelect={() => {
                  void navigator.clipboard.writeText(m.text ?? '');
                  toast(t('message.copied'));
                }}
              >
                <CopyIcon /> {t('message.copy')}
              </DropdownMenuItem>
            )}
            {isMe && m.type === 'text' && (
              <DropdownMenuItem onSelect={() => onEdit(m)}>
                <PencilIcon /> {t('message.edit')}
              </DropdownMenuItem>
            )}
            {(isMe || canModerate) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                  <Trash2Icon /> {t('message.delete')}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {confirmDelete && (
        <ConfirmDialog
          title={t('message.deleteTitle')}
          body={t('message.deleteBody')}
          confirmLabel={t('message.delete')}
          danger
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
});

/** Optimistic (not yet acknowledged) or failed message. */
export function PendingBubble({ item }: { item: OutboxItem }) {
  const { t } = useTranslation();
  const retry = useChat((s) => s.retry);
  const discard = useChat((s) => s.discard);
  const failed = item.status === 'failed';
  const meta = (
    <span className="inline-flex items-center gap-1 text-[11px] leading-none tabular-nums opacity-70">
      <span>{dayjs(item.createdAt).format('HH:mm')}</span>
      {failed ? <AlertCircleIcon className="size-3.5" /> : <Ticks tick="pending" />}
    </span>
  );
  return (
    <div className="mt-0.5 flex flex-row-reverse items-end gap-2" data-testid="pending-message" data-status={item.status}>
      <div className="flex max-w-[min(80%,34rem)] flex-col items-end gap-1">
        {item.type === 'like' ? (
          <span className={cn('text-5xl leading-none', !failed && 'opacity-70')}>👍</span>
        ) : (
          <div
            className={cn(
              'rounded-2xl bg-bubble-out px-3 py-1.5 text-bubble-out-foreground',
              !failed && 'opacity-75',
              failed && 'ring-2 ring-destructive',
            )}
          >
            <TextWithMeta text={item.text ? item.text : `📎 ${t('message.file')}`} meta={meta} />
          </div>
        )}
        {failed && (
          <div className="flex items-center gap-1.5 text-xs text-destructive">
            <span className="max-w-48 truncate" title={item.error}>
              {t('message.failed')}
            </span>
            <Button size="xs" variant="outline" onClick={() => void retry(item.uid)}>
              {t('message.retry')}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => void discard(item.uid)}>
              {t('common.discard')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
