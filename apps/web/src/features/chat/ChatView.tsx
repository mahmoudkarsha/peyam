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
  const myCallId = useCall((s) => s.callId);
  const startCall = useCall((s) => s.start);
  const joinCall = useCall((s) => s.join);
  const activeCall = useCall((s) => s.active[conversationId]);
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

  // No calls in channels. Group calls need allowGroupCalls (older servers omit it: treat as on).
  const callsShown =
    Boolean(settings?.allowCalls) &&
    (conv.type === 'direct' || (conv.type === 'group' && settings?.allowGroupCalls !== false));
  const canCall = callsShown && (conv.type !== 'direct' || Boolean(peer)) && callStatus === 'idle';
  const recordedHint = settings?.recordCalls ? ` · ${t('call.recordedHint')}` : '';
  const call = (video: boolean) => void startCall(conversationId, video);
  const showJoinBanner = conv.type === 'group' && activeCall && activeCall.callId !== myCallId;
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
        {callsShown && (
          <>
            <button
              className="icon-btn"
              data-call="voice"
              onClick={() => call(false)}
              disabled={!canCall}
              aria-label={t(conv.type === 'group' ? 'call.groupVoice' : 'call.voice')}
              title={t(conv.type === 'group' ? 'call.groupVoice' : 'call.voice') + recordedHint}
            >
              <Icon name="phone" />
            </button>
            {settings?.allowVideo && (
              <button
                className="icon-btn"
                data-call="video"
                onClick={() => call(true)}
                disabled={!canCall}
                aria-label={t(conv.type === 'group' ? 'call.groupVideo' : 'call.video')}
                title={t(conv.type === 'group' ? 'call.groupVideo' : 'call.video') + recordedHint}
              >
                <Icon name="video" />
              </button>
            )}
          </>
        )}
        {conv.type === 'direct' && (
          <>
            <button className="icon-btn" onClick={() => void poke()} aria-label={t('chat.poke')} title={t('chat.poke')}>
              <Icon name="bell" />
            </button>
          </>
        )}
        <button className="icon-btn" onClick={() => setShowInfo(true)} aria-label={t('chat.info')}>
          <Icon name="more" />
        </button>
      </header>

      {showJoinBanner && (
        <div className="call-banner" role="status">
          <span className="call-banner-icon">
            <Icon name={activeCall.video ? 'video' : 'phone'} size={18} />
          </span>
          <span className="spacer">
            <strong>{t('call.inProgress')}</strong>
            <span className="muted">
              {' · '}
              {t('call.participants', { count: activeCall.participantIds.length })}
              {(activeCall.recorded || settings?.recordCalls) && ` · ${t('call.recordedHint')}`}
            </span>
          </span>
          <button
            className="btn sm"
            data-action="join-call"
            disabled={callStatus !== 'idle'}
            onClick={() => void joinCall(activeCall.callId, { conversationId })}
          >
            {t('call.join')}
          </button>
        </div>
      )}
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
