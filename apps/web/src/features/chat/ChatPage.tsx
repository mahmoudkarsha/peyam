import { MessagesSquareIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { cn } from 'cn';
import { useRealtime } from '@/realtime/useRealtime';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { CallLayer } from '../calls/CallLayer';
import { RecordingNoticeModal } from '../calls/RecordingNoticeModal';
import { ChatView } from './ChatView';
import { Sidebar } from './Sidebar';

export function ChatPage() {
  const { t } = useTranslation();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const me = useSession((s) => s.me)!;
  const orgId = me.active?.org?.id ?? null;
  useRealtime(orgId, me.user.id);

  const setActive = useChat((s) => s.setActive);
  const exists = useChat((s) => (conversationId ? Boolean(s.conversations[conversationId]) : false));
  const loadedList = useChat((s) => Object.keys(s.conversations).length > 0 || s.connection === 'online');

  useEffect(() => {
    setActive(conversationId ?? null);
    return () => setActive(null);
  }, [conversationId, setActive]);

  useEffect(() => {
    // Unknown conversation id (removed, other org): go home once the list is known.
    if (conversationId && loadedList && !exists) {
      const timer = setTimeout(() => {
        if (!useChat.getState().conversations[conversationId]) navigate('/', { replace: true });
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [conversationId, exists, loadedList, navigate]);

  return (
    <div className="flex h-full overflow-hidden bg-background">
      <Sidebar
        activeId={conversationId ?? null}
        className={cn('w-full shrink-0 border-e md:w-[340px] lg:w-[380px]', conversationId && 'max-md:hidden')}
      />
      <main
        data-chat-main
        className={cn('relative flex min-w-0 flex-1 flex-col', !conversationId && 'max-md:hidden')}
      >
        {conversationId && exists ? (
          <ChatView key={conversationId} conversationId={conversationId} />
        ) : (
          <div className="chat-backdrop grid flex-1 place-items-center p-6 text-center">
            <div className="flex max-w-xs flex-col items-center gap-3">
              <div className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
                <MessagesSquareIcon className="size-8" />
              </div>
              <h2 className="text-lg font-semibold">{me.active?.org?.name}</h2>
              <p className="text-sm text-muted-foreground">{t('chat.pickConversation')}</p>
            </div>
          </div>
        )}
      </main>
      <CallLayer />
      <RecordingNoticeModal />
    </div>
  );
}
