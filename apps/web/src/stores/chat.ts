import { create } from 'zustand';
import type {
  ConversationDto,
  MemberProfile,
  MessageDto,
  PresenceEvent,
  ReceiptUpdate,
  TypingEvent,
} from '@messenger/shared';
import { api } from '@/lib/api';
import { CACHE_MESSAGES_PER_CONVERSATION, type Contact, db, type OutboxItem } from '@/lib/db';
import { emitWithAck, socket } from '@/lib/socket';

const PAGE = 50;
const TYPING_TTL = 6000;

export interface ConvMessages {
  items: MessageDto[];
  hasMore: boolean;
  loading: boolean;
  loaded: boolean;
}

export interface Draft {
  type: MessageDto['type'];
  text?: string;
  fileId?: string;
  replyToId?: string;
}

interface ChatState {
  orgId: string | null;
  userId: string | null;
  conversations: Record<string, ConversationDto>;
  messages: Record<string, ConvMessages>;
  outbox: Record<string, OutboxItem[]>;
  typing: Record<string, Record<string, number>>;
  presence: Record<string, PresenceEvent>;
  members: Record<string, MemberProfile>;
  contacts: Contact[];
  activeId: string | null;
  connection: 'connecting' | 'online' | 'offline';
  /** last time a full sync completed (ISO), used for incremental `updatedSince` */
  syncedAt: string | null;

  init(orgId: string, userId: string): Promise<void>;
  reset(): void;
  setConnection(c: ChatState['connection']): void;
  setActive(id: string | null): void;

  loadConversations(): Promise<void>;
  loadOlder(conversationId: string): Promise<void>;
  ensureLoaded(conversationId: string): Promise<void>;
  syncAfterReconnect(): Promise<void>;

  upsertConversation(c: ConversationDto): void;
  removeConversation(id: string): void;
  applyMessage(m: MessageDto, opts?: { incoming?: boolean }): void;
  applyReceipt(r: ReceiptUpdate): void;
  setTyping(t: TypingEvent): void;
  setPresence(list: PresenceEvent[]): void;
  ensureMembers(userIds: string[]): Promise<void>;
  setMember(p: MemberProfile): void;

  send(conversationId: string, draft: Draft): Promise<void>;
  retry(uid: string): Promise<void>;
  discard(uid: string): Promise<void>;
  flushOutbox(): Promise<void>;
  markRead(conversationId: string): void;

  addContact(c: Omit<Contact, 'key' | 'orgId' | 'addedAt'>): Promise<void>;
  removeContact(userId: string): Promise<void>;
}

const empty = (): ConvMessages => ({ items: [], hasMore: true, loading: false, loaded: false });

function insertSorted(items: MessageDto[], m: MessageDto): MessageDto[] {
  const idx = items.findIndex((x) => x.id === m.id);
  if (idx >= 0) {
    const copy = items.slice();
    copy[idx] = m;
    return copy;
  }
  if (items.length === 0 || items[items.length - 1]!.seq < m.seq) return [...items, m];
  const copy = [...items, m];
  copy.sort((a, b) => a.seq - b.seq);
  return copy;
}

let memberLookupQueue = new Set<string>();
let memberLookupTimer: ReturnType<typeof setTimeout> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
const dirtyMessages = new Map<string, MessageDto>();

export const useChat = create<ChatState>((set, get) => {
  const persistMessage = (m: MessageDto) => {
    dirtyMessages.set(m.id, m);
    if (persistTimer) return;
    persistTimer = setTimeout(async () => {
      persistTimer = null;
      const orgId = get().orgId;
      if (!orgId) return;
      const batch = [...dirtyMessages.values()].map((x) => ({ ...x, orgId }));
      dirtyMessages.clear();
      try {
        await db().messages.bulkPut(batch);
      } catch {
        /* cache is best-effort */
      }
    }, 300);
  };

  const persistConversation = (c: ConversationDto) => {
    const orgId = get().orgId;
    if (!orgId) return;
    db()
      .conversations.put({ ...c, orgId })
      .catch(() => undefined);
  };

  const sendOutboxItem = async (item: OutboxItem) => {
    try {
      const message = await emitWithAck<MessageDto>('message:send', {
        uid: item.uid,
        conversationId: item.conversationId,
        type: item.type,
        text: item.text,
        fileId: item.fileId,
        replyToId: item.replyToId,
      });
      get().applyMessage(message);
    } catch (err) {
      const e = err as Error & { code?: string };
      // Timeouts/disconnects stay pending (retried on reconnect); rejections fail.
      const status: OutboxItem['status'] = e.code === 'TIMEOUT' || !socket.connected ? 'pending' : 'failed';
      const updated = { ...item, status, error: e.message };
      await db().outbox.put(updated).catch(() => undefined);
      set((s) => ({
        outbox: {
          ...s.outbox,
          [item.conversationId]: (s.outbox[item.conversationId] ?? []).map((o) => (o.uid === item.uid ? updated : o)),
        },
      }));
    }
  };

  return {
    orgId: null,
    userId: null,
    conversations: {},
    messages: {},
    outbox: {},
    typing: {},
    presence: {},
    members: {},
    contacts: [],
    activeId: null,
    connection: 'connecting',
    syncedAt: null,

    async init(orgId, userId) {
      set({ ...initialState(), orgId, userId });
      const d = db();
      const [convs, members, contacts, outbox, meta] = await Promise.all([
        d.conversations.where('orgId').equals(orgId).toArray(),
        d.members.where('orgId').equals(orgId).toArray(),
        d.contacts.where('orgId').equals(orgId).toArray(),
        d.outbox.where('orgId').equals(orgId).toArray(),
        d.meta.get(`syncedAt:${orgId}`),
      ]);
      const outboxByConv: Record<string, OutboxItem[]> = {};
      for (const o of outbox.sort((a, b) => a.createdAt - b.createdAt)) {
        (outboxByConv[o.conversationId] ??= []).push(o);
      }
      set({
        conversations: Object.fromEntries(convs.map((c) => [c.id, c])),
        members: Object.fromEntries(members.map((m) => [m.userId, m])),
        contacts,
        outbox: outboxByConv,
        syncedAt: (meta?.value as string) ?? null,
      });
      if (memberLookupQueue.size) void get().ensureMembers([]);
    },

    reset() {
      if (memberLookupTimer) clearTimeout(memberLookupTimer);
      memberLookupTimer = null;
      memberLookupQueue = new Set();
      set(initialState());
    },

    setConnection(connection) {
      set({ connection });
    },

    setActive(id) {
      set({ activeId: id });
      if (id) {
        void get().ensureLoaded(id);
        get().markRead(id);
      }
    },

    async loadConversations() {
      const list = await api<ConversationDto[]>('/conversations');
      const orgId = get().orgId;
      if (!orgId) return;
      set({ conversations: Object.fromEntries(list.map((c) => [c.id, c])) });
      const d = db();
      await d.transaction('rw', d.conversations, async () => {
        await d.conversations.where('orgId').equals(orgId).delete();
        await d.conversations.bulkPut(list.map((c) => ({ ...c, orgId })));
      });
      const userIds = new Set<string>();
      for (const c of list) {
        c.members.forEach((m) => userIds.add(m.userId));
        if (c.lastMessage) userIds.add(c.lastMessage.senderId);
      }
      void get().ensureMembers([...userIds]);
    },

    async ensureLoaded(conversationId) {
      const cur = get().messages[conversationId];
      if (cur?.loaded || cur?.loading) return;
      // Instant paint from the local cache, then refresh from the server.
      const cached = await db()
        .messages.where('[conversationId+seq]')
        .between([conversationId, -Infinity], [conversationId, Infinity])
        .reverse()
        .limit(PAGE)
        .toArray()
        .catch(() => []);
      if (cached.length) {
        set((s) => ({
          messages: { ...s.messages, [conversationId]: { ...empty(), items: cached.reverse(), loading: true } },
        }));
      } else {
        set((s) => ({ messages: { ...s.messages, [conversationId]: { ...empty(), loading: true } } }));
      }
      try {
        const page = await api<MessageDto[]>(`/conversations/${conversationId}/messages`, { query: { limit: PAGE } });
        set((s) => {
          const prev = s.messages[conversationId]?.items ?? [];
          let items = page;
          // keep newer realtime messages that arrived meanwhile
          for (const m of prev) if (!page.some((p) => p.id === m.id) && m.seq > (page.at(-1)?.seq ?? 0)) items = insertSorted(items, m);
          return {
            messages: {
              ...s.messages,
              [conversationId]: { items, hasMore: page.length === PAGE, loading: false, loaded: true },
            },
          };
        });
        page.forEach(persistMessage);
        void get().ensureMembers([...new Set(page.map((m) => m.senderId))]);
      } catch {
        set((s) => ({
          messages: { ...s.messages, [conversationId]: { ...(s.messages[conversationId] ?? empty()), loading: false } },
        }));
      }
    },

    async loadOlder(conversationId) {
      const cur = get().messages[conversationId];
      if (!cur || cur.loading || !cur.hasMore) return;
      const first = cur.items[0];
      set((s) => ({ messages: { ...s.messages, [conversationId]: { ...cur, loading: true } } }));
      try {
        const page = await api<MessageDto[]>(`/conversations/${conversationId}/messages`, {
          query: { limit: PAGE, beforeSeq: first?.seq },
        });
        set((s) => {
          const c = s.messages[conversationId] ?? empty();
          const ids = new Set(c.items.map((m) => m.id));
          return {
            messages: {
              ...s.messages,
              [conversationId]: {
                ...c,
                items: [...page.filter((m) => !ids.has(m.id)), ...c.items],
                hasMore: page.length === PAGE,
                loading: false,
              },
            },
          };
        });
        void get().ensureMembers([...new Set(page.map((m) => m.senderId))]);
      } catch {
        set((s) => ({
          messages: { ...s.messages, [conversationId]: { ...(s.messages[conversationId] ?? empty()), loading: false } },
        }));
      }
    },

    /** After (re)connecting: refresh the list, fetch changes for loaded conversations, ack delivery. */
    async syncAfterReconnect() {
      const startedAt = new Date().toISOString();
      const since = get().syncedAt;
      await get().loadConversations();
      const loaded = Object.entries(get().messages).filter(([, v]) => v.loaded);
      for (const [conversationId] of loaded) {
        if (!get().conversations[conversationId]) continue;
        let cursor = since ?? new Date(Date.now() - 7 * 86400_000).toISOString();
        for (let i = 0; i < 20; i++) {
          const page = await api<MessageDto[]>(`/conversations/${conversationId}/messages`, {
            query: { updatedSince: cursor, limit: 200 },
          }).catch(() => [] as MessageDto[]);
          page.forEach((m) => get().applyMessage(m));
          if (page.length < 200) break;
          cursor = page[page.length - 1]!.updatedAt;
        }
      }
      // Delivery receipts for everything the server says we have not acknowledged.
      const me = get().userId;
      for (const c of Object.values(get().conversations)) {
        const mine = c.members.find((m) => m.userId === me);
        if (c.lastSeq > (mine?.deliveredSeq ?? 0)) socket.emit('receipt:delivered', { conversationId: c.id, seq: c.lastSeq });
      }
      if (get().activeId) get().markRead(get().activeId!);
      const orgId = get().orgId;
      set({ syncedAt: startedAt });
      if (orgId) await db().meta.put({ key: `syncedAt:${orgId}`, value: startedAt }).catch(() => undefined);
      await get().flushOutbox();
    },

    upsertConversation(c) {
      set((s) => ({ conversations: { ...s.conversations, [c.id]: c } }));
      persistConversation(c);
      void get().ensureMembers(c.members.map((m) => m.userId));
    },

    removeConversation(id) {
      set((s) => {
        const { [id]: _, ...rest } = s.conversations;
        const { [id]: __, ...msgs } = s.messages;
        return { conversations: rest, messages: msgs, activeId: s.activeId === id ? null : s.activeId };
      });
      const d = db();
      void d.conversations.delete(id).catch(() => undefined);
      void d.messages
        .where('[conversationId+seq]')
        .between([id, -Infinity], [id, Infinity])
        .delete()
        .catch(() => undefined);
    },

    applyMessage(m, opts) {
      const s = get();
      const me = s.userId;
      const conv = s.conversations[m.conversationId];
      const isNew = !(s.messages[m.conversationId]?.items ?? []).some((x) => x.id === m.id);

      set((st) => {
        const cm = st.messages[m.conversationId];
        const messages = cm
          ? { ...st.messages, [m.conversationId]: { ...cm, items: insertSorted(cm.items, m) } }
          : st.messages;
        const outboxList = st.outbox[m.conversationId];
        const outbox = outboxList?.some((o) => o.uid === m.uid)
          ? { ...st.outbox, [m.conversationId]: outboxList.filter((o) => o.uid !== m.uid) }
          : st.outbox;

        let conversations = st.conversations;
        if (conv) {
          const isLatest = m.seq >= conv.lastSeq;
          const fromOther = m.senderId !== me;
          const viewing = st.activeId === m.conversationId && document.visibilityState === 'visible';
          const updated: ConversationDto = {
            ...conv,
            lastSeq: Math.max(conv.lastSeq, m.seq),
            lastMessage: isLatest ? m : conv.lastMessage?.id === m.id ? m : conv.lastMessage,
            lastMessageAt: isLatest ? m.createdAt : conv.lastMessageAt,
            unreadCount:
              isNew && opts?.incoming && fromOther && !viewing ? conv.unreadCount + 1 : conv.unreadCount,
            members: fromOther
              ? conv.members
              : conv.members.map((x) => (x.userId === me ? { ...x, readSeq: Math.max(x.readSeq, m.seq), deliveredSeq: Math.max(x.deliveredSeq, m.seq) } : x)),
          };
          conversations = { ...st.conversations, [m.conversationId]: updated };
        }
        return { messages, outbox, conversations };
      });

      persistMessage(m);
      if (s.outbox[m.conversationId]?.some((o) => o.uid === m.uid)) void db().outbox.delete(m.uid).catch(() => undefined);
      const c = get().conversations[m.conversationId];
      if (c) persistConversation(c);
      if (!s.members[m.senderId]) void get().ensureMembers([m.senderId]);

      if (opts?.incoming && m.senderId !== me && isNew) {
        socket.emit('receipt:delivered', { conversationId: m.conversationId, seq: m.seq });
        if (s.activeId === m.conversationId && document.visibilityState === 'visible') get().markRead(m.conversationId);
      }
    },

    applyReceipt(r) {
      set((s) => {
        const c = s.conversations[r.conversationId];
        if (!c) return s;
        const exists = c.members.some((m) => m.userId === r.userId);
        const members = exists
          ? c.members.map((m) => (m.userId === r.userId ? { ...m, deliveredSeq: r.deliveredSeq, readSeq: r.readSeq } : m))
          : [...c.members, { userId: r.userId, role: 'member' as const, deliveredSeq: r.deliveredSeq, readSeq: r.readSeq }];
        const unreadCount =
          r.userId === s.userId ? Math.max(0, c.lastSeq - r.readSeq) : c.unreadCount;
        return { conversations: { ...s.conversations, [c.id]: { ...c, members, unreadCount } } };
      });
    },

    setTyping(t) {
      set((s) => {
        const conv = { ...(s.typing[t.conversationId] ?? {}) };
        if (t.typing) conv[t.userId] = Date.now() + TYPING_TTL;
        else delete conv[t.userId];
        return { typing: { ...s.typing, [t.conversationId]: conv } };
      });
    },

    setPresence(list) {
      set((s) => {
        const presence = { ...s.presence };
        for (const p of list) presence[p.userId] = p;
        return { presence };
      });
    },

    async ensureMembers(userIds) {
      const known = get().members;
      for (const id of userIds) if (id && !known[id]) memberLookupQueue.add(id);
      if (memberLookupQueue.size === 0 || memberLookupTimer) return;
      memberLookupTimer = setTimeout(async () => {
        memberLookupTimer = null;
        const orgId = get().orgId;
        if (!orgId) return; // ids stay queued until an org is active
        const ids = [...memberLookupQueue];
        memberLookupQueue = new Set();
        for (let i = 0; i < ids.length; i += 400) {
          const chunk = ids.slice(i, i + 400);
          try {
            const profiles = await api<MemberProfile[]>('/members/lookup', { query: { ids: chunk.join(',') } });
            set((s) => ({ members: { ...s.members, ...Object.fromEntries(profiles.map((p) => [p.userId, p])) } }));
            await db()
              .members.bulkPut(profiles.map((p) => ({ ...p, orgId, key: `${orgId}:${p.userId}` })))
              .catch(() => undefined);
            if (socket.connected) {
              socket.emit('presence:query', { userIds: chunk }, (res) => {
                if (res.ok && res.data) get().setPresence(res.data);
              });
            }
          } catch {
            // Retry later (e.g. while offline).
            chunk.forEach((id) => memberLookupQueue.add(id));
            setTimeout(() => void get().ensureMembers([]), 3000);
          }
        }
      }, 50);
    },

    setMember(p) {
      set((s) => ({ members: { ...s.members, [p.userId]: p } }));
    },

    async send(conversationId, draft) {
      const orgId = get().orgId;
      if (!orgId) return;
      const item: OutboxItem = {
        uid: crypto.randomUUID(),
        orgId,
        conversationId,
        type: draft.type,
        text: draft.text,
        fileId: draft.fileId,
        replyToId: draft.replyToId,
        createdAt: Date.now(),
        status: 'pending',
      };
      set((s) => ({ outbox: { ...s.outbox, [conversationId]: [...(s.outbox[conversationId] ?? []), item] } }));
      await db().outbox.put(item).catch(() => undefined);
      if (socket.connected) await sendOutboxItem(item);
    },

    async retry(uid) {
      const item = Object.values(get().outbox).flat().find((o) => o.uid === uid);
      if (!item) return;
      const pending = { ...item, status: 'pending' as const, error: undefined };
      set((s) => ({
        outbox: { ...s.outbox, [item.conversationId]: (s.outbox[item.conversationId] ?? []).map((o) => (o.uid === uid ? pending : o)) },
      }));
      await sendOutboxItem(pending);
    },

    async discard(uid) {
      set((s) => {
        const outbox: Record<string, OutboxItem[]> = {};
        for (const [k, v] of Object.entries(s.outbox)) outbox[k] = v.filter((o) => o.uid !== uid);
        return { outbox };
      });
      await db().outbox.delete(uid).catch(() => undefined);
    },

    async flushOutbox() {
      const pending = Object.values(get().outbox)
        .flat()
        .filter((o) => o.status === 'pending')
        .sort((a, b) => a.createdAt - b.createdAt);
      for (const item of pending) {
        if (!socket.connected) break;
        await sendOutboxItem(item);
      }
    },

    markRead(conversationId) {
      const c = get().conversations[conversationId];
      if (!c) return;
      const me = c.members.find((m) => m.userId === get().userId);
      if (c.unreadCount === 0 && (me?.readSeq ?? 0) >= c.lastSeq) return;
      set((s) => ({ conversations: { ...s.conversations, [conversationId]: { ...c, unreadCount: 0 } } }));
      if (c.lastSeq > 0) socket.emit('receipt:read', { conversationId, seq: c.lastSeq });
    },

    async addContact(c) {
      const orgId = get().orgId;
      if (!orgId) return;
      const contact: Contact = { ...c, orgId, key: `${orgId}:${c.userId}`, addedAt: Date.now() };
      await db().contacts.put(contact);
      set((s) => ({ contacts: [...s.contacts.filter((x) => x.userId !== c.userId), contact] }));
    },

    async removeContact(userId) {
      const orgId = get().orgId;
      if (!orgId) return;
      await db().contacts.delete(`${orgId}:${userId}`);
      set((s) => ({ contacts: s.contacts.filter((x) => x.userId !== userId) }));
    },
  };
});

function initialState() {
  return {
    orgId: null,
    userId: null,
    conversations: {},
    messages: {},
    outbox: {},
    typing: {},
    presence: {},
    members: {},
    contacts: [],
    activeId: null,
    connection: 'connecting' as const,
    syncedAt: null,
  };
}

/** Prune the local message cache (called occasionally). */
export async function pruneCache(conversationId: string) {
  const d = db();
  const keys = await d.messages
    .where('[conversationId+seq]')
    .between([conversationId, -Infinity], [conversationId, Infinity])
    .primaryKeys();
  if (keys.length > CACHE_MESSAGES_PER_CONVERSATION) {
    await d.messages.bulkDelete(keys.slice(0, keys.length - CACHE_MESSAGES_PER_CONVERSATION));
  }
}
