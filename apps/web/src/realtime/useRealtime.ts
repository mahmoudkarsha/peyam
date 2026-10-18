import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { MessageDto } from '@messenger/shared';
import { callLabel } from '@/features/chat/helpers';
import { socket } from '@/lib/socket';
import { sounds } from '@/lib/sounds';
import { useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';

function previewText(m: MessageDto, t: (k: string, o?: Record<string, unknown>) => string, me: string): string {
  if (m.type === 'text') return m.text ?? '';
  if (m.type === 'call' && m.call) return callLabel(m.call, m.senderId === me, t);
  if (m.type === 'like') return '👍';
  if (m.type === 'image') return t('message.photo');
  if (m.type === 'voice' || m.type === 'audio') return t('message.voice');
  if (m.type === 'video') return t('message.video');
  return m.file?.name ?? t('message.file');
}

/**
 * Connects the socket for the active org and wires every server event into the stores.
 * Mounted once by the authenticated app shell.
 */
export function useRealtime(orgId: string | null, userId: string | null) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!orgId || !userId) return;
    let cancelled = false;
    const chat = useChat.getState();
    const calls = useCall.getState();

    void chat.init(orgId, userId).then(() => {
      if (cancelled) return;
      // Show cached data immediately, then go online.
      socket.connect();
      if (!socket.connected) void useChat.getState().loadConversations().catch(() => undefined);
    });

    const onConnect = () => {
      useChat.getState().setConnection('online');
      // Calls running in my conversations (the "Join" banner) after load or reconnect.
      void useCall.getState().loadActive();
      void useChat.getState().syncAfterReconnect().catch(() => undefined);
    };
    const onDisconnect = () => useChat.getState().setConnection('offline');
    const onConnectError = (err: Error) => {
      useChat.getState().setConnection('offline');
      if (['UNAUTHORIZED', 'NO_ACTIVE_ORG', 'NOT_MEMBER', 'ORG_SUSPENDED'].includes(err.message)) {
        socket.disconnect();
        void useSession.getState().load();
      }
    };

    const onMessage = (m: MessageDto) => {
      const s = useChat.getState();
      s.applyMessage(m, { incoming: true });
      if (m.senderId === userId) return;
      const viewing = s.activeId === m.conversationId && document.visibilityState === 'visible';
      if (viewing) return;
      sounds.play('incoming');
      if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
        const sender = s.members[m.senderId]?.name ?? '';
        const conv = s.conversations[m.conversationId];
        const n = new Notification(conv?.type === 'direct' ? sender : `${conv?.name ?? ''} · ${sender}`, {
          body: previewText(m, t, userId),
          tag: m.conversationId,
          icon: '/icons/icon-192.png',
        });
        n.onclick = () => {
          window.focus();
          useChat.getState().setActive(m.conversationId);
          n.close();
        };
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('message:new', onMessage);
    socket.on('message:updated', (m) => useChat.getState().applyMessage(m));
    socket.on('receipt:update', (r) => useChat.getState().applyReceipt(r));
    socket.on('conversation:upsert', (c) => useChat.getState().upsertConversation(c));
    socket.on('conversation:removed', ({ conversationId }) => useChat.getState().removeConversation(conversationId));
    socket.on('typing', (e) => useChat.getState().setTyping(e));
    socket.on('presence', (p) => useChat.getState().setPresence([p]));
    socket.on('poke', ({ conversationId, fromUserId }) => {
      const name = useChat.getState().members[fromUserId]?.name ?? '';
      sounds.play('poke');
      toast(t('chat.pokedBy', { name }));
      void conversationId;
    });
    socket.on('session:force-logout', ({ reason }) => useSession.getState().forceLogout(reason));
    socket.on('org:settings', () => void useSession.getState().load());
    socket.on('call:incoming', (e) => calls.onIncoming(e));
    socket.on('call:answered', (e) => void useCall.getState().onAnswered(e));
    socket.on('call:ice', (e) => void useCall.getState().onIce({ callId: e.callId, candidate: e.candidate as RTCIceCandidateInit }));
    socket.on('call:ended', (e) => useCall.getState().onEnded(e));
    socket.on('call:started', (e) => useCall.getState().onStarted(e));
    socket.on('call:participants', (e) => useCall.getState().onParticipants(e));
    socket.on('call:recording', (e) => useCall.getState().onRecording(e));
    socket.on('call:screen', (e) => useCall.getState().onScreen(e));
    socket.on('org:recording-notice', (n) => useSession.getState().setRecordingNotice(n));

    const onVisible = () => {
      const s = useChat.getState();
      if (document.visibilityState === 'visible' && s.activeId) s.markRead(s.activeId);
    };
    document.addEventListener('visibilitychange', onVisible);

    // Expire stale typing indicators.
    const typingTimer = setInterval(() => {
      const s = useChat.getState();
      const now = Date.now();
      let changed = false;
      const typing: typeof s.typing = {};
      for (const [cid, users] of Object.entries(s.typing)) {
        const kept = Object.fromEntries(Object.entries(users).filter(([, exp]) => exp > now));
        if (Object.keys(kept).length !== Object.keys(users).length) changed = true;
        typing[cid] = kept;
      }
      if (changed) useChat.setState({ typing });
    }, 2000);

    return () => {
      cancelled = true;
      socket.removeAllListeners();
      socket.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(typingTimer);
      useChat.getState().reset();
      useCall.setState({ active: {} });
    };
  }, [orgId, userId, t]);
}
