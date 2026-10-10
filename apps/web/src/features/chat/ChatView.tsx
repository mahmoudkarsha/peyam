import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import type { MessageDto } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar, errorMessage } from '@/components/ui';
import { emitWithAck } from '@/lib/socket';
import { useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { Composer } from './Composer';
import { ConversationInfo } from './ConversationInfo';
import { conversationAvatar, conversationTitle, lastSeenLabel, peerId } from './helpers';
import { MessageList } from './MessageList';

export function ChatView({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const conv = useChat((s) => s.conversations[conversationId])!;
  const userId = useChat((s) => s.userId);
  const members = useChat((s) => s.members);
  const peer = peerId(conv, userId);
  const presence = useChat((s) => (peer ? s.presence[peer] : undefined));
  const typingUsers = useChat(useShallow((s) => Object.keys(s.typing[conversationId] ?? {})));
  const settings = useSession((s) => s.me?.active?.settings);
  const callStatus = useCall((s) => s.status);
  const startCall = useCall((s) => s.start);
  const [replyTo, setReplyTo] = useState<MessageDto | null>(null);
  const [editing, setEditing] = useState<MessageDto | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const title = conversationTitle(conv, userId, members, t);
  let status: { text: string; cls: string };
  if (typingUsers.length) {
    status = {
      text:
        conv.type === 'direct'
          ? t('chat.typing')
          : t('chat.userTyping', { name: members[typingUsers[0]!]?.name ?? '' }),
      cls: 'typing',
    };
  } else if (conv.type === 'direct') {
    status = presence?.online
      ? { text: t('presence.online'), cls: 'online' }
      : { text: lastSeenLabel(presence?.lastSeen ?? null, t), cls: '' };
  } else {
    status = {
      text: t(conv.type === 'channel' ? 'chat.subscribers' : 'chat.members', { count: conv.memberCount }),
      cls: '',
    };
  }

  const canCall = conv.type === 'direct' && settings?.allowCalls && peer && callStatus === 'idle';
  const call = (video: boolean) => {
    if (!peer) return;
    void startCall(conversationId, peer, video);
  };
  const poke = async () => {
    try {
      await emitWithAck('poke', { conversationId });
      toast(t('chat.pokeSent'), 'success');
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <>
      <header className="chat-header">
        <button className="icon-btn back-btn" onClick={() => navigate('/')} aria-label={t('common.back')}>
          <Icon name="back" style={{ transform: document.dir === 'rtl' ? 'scaleX(-1)' : undefined }} />
        </button>
        <Avatar
          name={title}
          src={conversationAvatar(conv, userId, members)}
          seed={conv.id}
          online={presence?.online}
          size={42}
          icon={conv.type === 'channel' ? <Icon name="megaphone" /> : conv.type === 'group' ? <Icon name="users" /> : undefined}
        />
        <div className="info" onClick={() => setShowInfo(true)}>
          <div className="name truncate">{title}</div>
          <div className={`status truncate ${status.cls}`}>{status.text}</div>
        </div>
        {conv.type === 'direct' && (
          <>
            <button className="icon-btn" onClick={() => call(false)} disabled={!canCall} aria-label={t('call.voice')} title={t('call.voice')}>
              <Icon name="phone" />
            </button>
            {settings?.allowVideo && (
              <button className="icon-btn" onClick={() => call(true)} disabled={!canCall} aria-label={t('call.video')} title={t('call.video')}>
                <Icon name="video" />
              </button>
            )}
            <button className="icon-btn" onClick={() => void poke()} aria-label={t('chat.poke')} title={t('chat.poke')}>
              <Icon name="bell" />
            </button>
          </>
        )}
        <button className="icon-btn" onClick={() => setShowInfo(true)} aria-label={t('chat.info')}>
          <Icon name="more" />
        </button>
      </header>

      <MessageList
        conversationId={conversationId}
        onReply={(m) => {
          setEditing(null);
          setReplyTo(m);
        }}
        onEdit={(m) => {
          setReplyTo(null);
          setEditing(m);
        }}
      />
      <div className="typing-line">{typingUsers.length > 0 && conv.type !== 'direct' ? status.text : ''}</div>
      <Composer
        conversationId={conversationId}
        readOnly={conv.type === 'channel' && conv.myRole !== 'admin'}
        replyTo={replyTo}
        editing={editing}
        onCancelContext={() => {
          setReplyTo(null);
          setEditing(null);
        }}
      />
      {showInfo && <ConversationInfo conversationId={conversationId} onClose={() => setShowInfo(false)} />}
    </>
  );
}
