import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { Icon } from '@/components/Icon';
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
    <div className={`chat-app${conversationId ? ' has-active' : ''}`}>
      <Sidebar activeId={conversationId ?? null} />
      <main className="chat-main">
        {conversationId && exists ? (
          <ChatView key={conversationId} conversationId={conversationId} />
        ) : (
          <div className="chat-empty">
            <div>
              <Icon name="chat" size={56} style={{ opacity: 0.4 }} />
              <h2 style={{ marginTop: 12 }}>{me.active?.org?.name}</h2>
              <p>{t('chat.pickConversation')}</p>
            </div>
          </div>
        )}
      </main>
      <CallLayer />
      <RecordingNoticeModal />
    </div>
  );
}
