import { ArrowLeftIcon, BellRingIcon, InfoIcon, MegaphoneIcon, PhoneIcon, UsersIcon, VideoIcon } from 'lucide-react';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { cn } from 'cn';
import type { MessageDto } from '@messenger/shared';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { errorMessage } from '@/lib/errors';
import { emitWithAck } from '@/lib/socket';
import { useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { TypingDots } from './ChatBits';
import { Composer } from './Composer';
import { ConversationInfo } from './ConversationInfo';
import { conversationAvatar, conversationTitle, lastSeenLabel, peerId } from './helpers';
import { MessageList } from './MessageList';

function HeaderAction({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="rounded-full text-muted-foreground hover:text-foreground" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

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
  let status: { text: string; kind: 'typing' | 'online' | 'plain' };
  if (typingUsers.length) {
    status = {
      text:
        conv.type === 'direct'
          ? t('chat.typing')
          : t('chat.userTyping', { name: members[typingUsers[0]!]?.name ?? '' }),
      kind: 'typing',
    };
  } else if (conv.type === 'direct') {
    status = presence?.online
      ? { text: t('presence.online'), kind: 'online' }
      : { text: lastSeenLabel(presence?.lastSeen ?? null, t), kind: 'plain' };
  } else {
    status = {
      text: t(conv.type === 'channel' ? 'chat.subscribers' : 'chat.members', { count: conv.memberCount }),
      kind: 'plain',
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
      <header
        data-testid="chat-header"
        className="z-10 flex h-16 shrink-0 items-center gap-1 border-b bg-background/85 px-2 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 md:px-4"
      >
        <Button
          variant="ghost"
          size="icon-lg"
          className="rounded-full md:hidden"
          onClick={() => navigate('/')}
          aria-label={t('common.back')}
        >
          <ArrowLeftIcon className="rtl:-scale-x-100" />
        </Button>
        <button
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setShowInfo(true)}
          data-testid="chat-header-info"
        >
          <UserAvatar
            name={title}
            src={conversationAvatar(conv, userId, members)}
            seed={conv.id}
            online={presence?.online}
            size={40}
            icon={conv.type === 'channel' ? <MegaphoneIcon /> : conv.type === 'group' ? <UsersIcon /> : undefined}
          />
          <span className="min-w-0">
            <span className="block truncate font-semibold" data-testid="chat-title">
              {title}
            </span>
            <span
              data-testid="chat-status"
              className={cn(
                'flex items-center gap-1.5 truncate text-xs',
                status.kind === 'typing' ? 'text-primary' : status.kind === 'online' ? 'text-success' : 'text-muted-foreground',
              )}
            >
              {status.kind === 'typing' && <TypingDots />}
              {status.text}
            </span>
          </span>
        </button>
        {callsShown && (
          <>
            <HeaderAction
              label={t(conv.type === 'group' ? 'call.groupVoice' : 'call.voice') + recordedHint}
              data-call="voice"
              data-recorded={settings?.recordCalls || undefined}
              onClick={() => call(false)}
              disabled={!canCall}
            >
              <PhoneIcon />
            </HeaderAction>
            {settings?.allowVideo && (
              <HeaderAction
                label={t(conv.type === 'group' ? 'call.groupVideo' : 'call.video') + recordedHint}
                data-call="video"
                data-recorded={settings?.recordCalls || undefined}
                onClick={() => call(true)}
                disabled={!canCall}
              >
                <VideoIcon />
              </HeaderAction>
            )}
          </>
        )}
        {conv.type === 'direct' && (
          <HeaderAction label={t('chat.poke')} onClick={() => void poke()} data-action="poke">
            <BellRingIcon />
          </HeaderAction>
        )}
        <HeaderAction label={t('chat.info')} onClick={() => setShowInfo(true)} data-action="info">
          <InfoIcon />
        </HeaderAction>
      </header>

      {showJoinBanner && (
        <div
          role="status"
          data-testid="call-banner"
          className="z-10 flex shrink-0 items-center gap-3 border-b bg-success/10 px-4 py-2 text-sm"
        >
          <span className="grid size-8 place-items-center rounded-full bg-success text-white">
            {activeCall.video ? <VideoIcon className="size-4" /> : <PhoneIcon className="size-4" />}
          </span>
          <span className="min-w-0 flex-1 truncate">
            <strong>{t('call.inProgress')}</strong>
            <span className="text-muted-foreground">
              {' · '}
              {t('call.participants', { count: activeCall.participantIds.length })}
              {(activeCall.recorded || settings?.recordCalls) && ` · ${t('call.recordedHint')}`}
            </span>
          </span>
          <Button
            size="sm"
            className="rounded-full bg-success text-white hover:bg-success/90"
            data-action="join-call"
            disabled={callStatus !== 'idle'}
            onClick={() => void joinCall(activeCall.callId, { conversationId })}
          >
            {t('call.join')}
          </Button>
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
      <Composer
        conversationId={conversationId}
        readOnly={conv.type === 'channel' && conv.myRole !== 'admin'}
        replyTo={replyTo}
        editing={editing}
        typing={typingUsers.length > 0 && conv.type !== 'direct' ? status.text : null}
        onCancelContext={() => {
          setReplyTo(null);
          setEditing(null);
        }}
      />
      <ConversationInfo conversationId={conversationId} open={showInfo} onClose={() => setShowInfo(false)} />
    </>
  );
}
