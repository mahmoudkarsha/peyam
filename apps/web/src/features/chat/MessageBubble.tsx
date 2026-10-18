import dayjs from 'dayjs';
import { memo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { ConversationType, MessageDto } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar, Confirm, errorMessage } from '@/components/ui';
import { fileUrl } from '@/lib/api';
import type { OutboxItem } from '@/lib/db';
import { useClickOutside } from '@/lib/hooks';
import { emitWithAck } from '@/lib/socket';
import { useChat } from '@/stores/chat';
import { toast } from '@/stores/toasts';
import { callLabel, fileSize, linkify, messagePreview } from './helpers';

export type Tick = 'pending' | 'sent' | 'delivered' | 'read';

function Ticks({ tick }: { tick: Tick }) {
  if (tick === 'pending') return <Icon name="clock" size={13} />;
  if (tick === 'sent') return <Icon name="check" size={14} />;
  return <Icon name="checks" size={15} className={`ticks${tick === 'read' ? ' read' : ''}`} />;
}

function MediaContent({ m }: { m: MessageDto }) {
  const { t } = useTranslation();
  const [zoom, setZoom] = useState(false);
  if (!m.file) return null;
  const url = fileUrl(m.file.fileId);
  if (m.type === 'image') {
    return (
      <>
        <img className="media" src={url} alt={m.file.name} loading="lazy" onClick={() => setZoom(true)} />
        {zoom &&
          createPortal(
            <div className="lightbox" onClick={() => setZoom(false)}>
              <img src={url} alt={m.file.name} />
            </div>,
            document.body,
          )}
      </>
    );
  }
  if (m.type === 'video') return <video className="media" src={url} controls preload="metadata" />;
  if (m.type === 'voice' || m.type === 'audio') return <audio src={url} controls preload="metadata" />;
  return (
    <a className="file-card" href={url} download={m.file.name}>
      <span className="icon">
        <Icon name="file" />
      </span>
      <span style={{ minWidth: 0 }}>
        <div className="name truncate">{m.file.name}</div>
        <div className="size">
          {fileSize(m.file.size)} · {t('message.download')}
        </div>
      </span>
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
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useClickOutside(menuRef, () => setMenu(false));

  if (m.type === 'system') {
    return <div className="day-sep">{m.text}</div>;
  }
  if (m.type === 'call') {
    const call = m.call;
    const missed = call?.status === 'missed';
    return (
      <div className={`call-log${missed ? ' missed' : ''}`} data-mid={m.id} data-call-status={call?.status}>
        <Icon name={missed ? 'phoneOff' : call?.video ? 'video' : 'phone'} size={16} />
        <span>{call ? callLabel(call, isMe, t) : t('call.title')}</span>
        {call?.recorded && <span className="pill warn call-log-rec">{t('call.log.recorded')}</span>}
        <span className="call-log-time">{dayjs(m.createdAt).format('HH:mm')}</span>
      </div>
    );
  }

  const deleted = Boolean(m.deletedAt);
  const showSender = !isMe && !grouped && conversationType !== 'direct';
  const showAvatar = !isMe && conversationType !== 'direct';

  const remove = async () => {
    try {
      await emitWithAck('message:delete', { messageId: m.id });
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <div className={`msg-row${isMe ? ' me' : ''}${grouped ? ' grouped' : ''}`} data-mid={m.id}>
      {showAvatar &&
        (grouped ? (
          <div className="msg-avatar-space" />
        ) : (
          <Avatar name={sender?.name ?? '?'} src={sender?.image} seed={m.senderId} size={32} />
        ))}
      <div className={`bubble${deleted ? ' deleted' : ''}${m.type === 'like' && !deleted ? ' like' : ''}`}>
        {showSender && <div className="sender">{sender?.name ?? t('chat.unknownUser')}</div>}
        {m.replyTo && !deleted && (
          <div className="reply-quote" onClick={() => onJump(m.replyTo!.id)}>
            <div className="who">{replySender?.name ?? ''}</div>
            <div className="truncate">
              {m.replyTo.text ?? messagePreview({ ...m, ...m.replyTo, file: null, deletedAt: null } as MessageDto, t)}
            </div>
          </div>
        )}
        {deleted ? (
          <div className="text">{t('message.deleted')}</div>
        ) : m.type === 'like' ? (
          <span>👍</span>
        ) : (
          <>
            <MediaContent m={m} />
            {m.text && <div className="text">{linkify(m.text)}</div>}
          </>
        )}
        <div className="meta">
          {m.editedAt && !deleted && <span>{t('message.edited')}</span>}
          <span>{dayjs(m.createdAt).format('HH:mm')}</span>
          {tick && !deleted && <Ticks tick={tick} />}
        </div>
      </div>
      {!deleted && (
        <div className={`msg-actions menu-anchor${menu ? ' open' : ''}`} ref={menuRef}>
          <button className="icon-btn" onClick={() => setMenu((v) => !v)} aria-label={t('message.actions')}>
            <Icon name="more" size={18} />
          </button>
          {menu && (
            <div className={`menu ${isMe ? 'end' : ''}`}>
              {conversationType !== 'channel' && (
                <button onClick={() => { setMenu(false); onReply(m); }}>
                  <Icon name="reply" /> {t('message.reply')}
                </button>
              )}
              {m.text && (
                <button
                  onClick={() => {
                    setMenu(false);
                    void navigator.clipboard.writeText(m.text ?? '');
                    toast(t('message.copied'));
                  }}
                >
                  <Icon name="copy" /> {t('message.copy')}
                </button>
              )}
              {isMe && m.type === 'text' && (
                <button onClick={() => { setMenu(false); onEdit(m); }}>
                  <Icon name="edit" /> {t('message.edit')}
                </button>
              )}
              {(isMe || canModerate) && (
                <button className="danger" onClick={() => { setMenu(false); setConfirmDelete(true); }}>
                  <Icon name="trash" /> {t('message.delete')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {confirmDelete && (
        <Confirm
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
  return (
    <div className={`msg-row me pending-row${item.status === 'failed' ? ' failed' : ''}`}>
      <div className={`bubble${item.type === 'like' ? ' like' : ''}`}>
        {item.type === 'like' ? <span>👍</span> : item.text ? <div className="text">{item.text}</div> : <div className="text">📎 {t('message.file')}</div>}
        <div className="meta">
          <span>{dayjs(item.createdAt).format('HH:mm')}</span>
          {item.status === 'pending' ? <Ticks tick="pending" /> : <Icon name="alert" size={13} />}
        </div>
        {item.status === 'failed' && (
          <div className="failed-actions">
            <span className="truncate" title={item.error}>{t('message.failed')}</span>
            <button className="btn sm secondary" onClick={() => void retry(item.uid)}>{t('message.retry')}</button>
            <button className="btn sm ghost" onClick={() => void discard(item.uid)}>{t('common.discard')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
