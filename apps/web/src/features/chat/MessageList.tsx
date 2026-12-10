import dayjs from 'dayjs';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MessageDto } from '@messenger/shared';
import { ArrowDownIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useChat } from '@/stores/chat';
import { DayPill } from './ChatBits';
import { dayLabel } from './helpers';
import { MessageBubble, PendingBubble, type Tick } from './MessageBubble';

const GROUP_WINDOW_MS = 5 * 60 * 1000;

export function MessageList({
  conversationId,
  onReply,
  onEdit,
}: {
  conversationId: string;
  onReply: (m: MessageDto) => void;
  onEdit: (m: MessageDto) => void;
}) {
  const { t } = useTranslation();
  const state = useChat((s) => s.messages[conversationId]);
  const outbox = useChat((s) => s.outbox[conversationId]);
  const conv = useChat((s) => s.conversations[conversationId])!;
  const userId = useChat((s) => s.userId);
  const loadOlder = useChat((s) => s.loadOlder);
  const markRead = useChat((s) => s.markRead);
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const prevHeight = useRef(0);
  const prevFirst = useRef<string | undefined>(undefined);
  const [showJump, setShowJump] = useState(false);
  const items = useMemo(() => state?.items ?? [], [state?.items]);

  const others = useMemo(() => conv.members.filter((m) => m.userId !== userId), [conv.members, userId]);
  const tickFor = useCallback(
    (m: MessageDto): Tick => {
      if (others.length === 0) return 'sent';
      if (others.every((o) => o.readSeq >= m.seq)) return 'read';
      if (others.every((o) => o.deliveredSeq >= m.seq)) return 'delivered';
      return 'sent';
    },
    [others],
  );

  // Keep scroll position when older messages are prepended; stick to bottom otherwise.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const first = items[0]?.id;
    if (prevFirst.current && first !== prevFirst.current && prevHeight.current) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
    prevFirst.current = first;
    prevHeight.current = el.scrollHeight;
  }, [items, outbox]);

  // My own new messages always scroll to the bottom.
  useEffect(() => {
    if (outbox?.length) {
      stick.current = true;
      ref.current?.scrollTo({ top: ref.current.scrollHeight });
    }
  }, [outbox?.length]);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const fromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stick.current = fromBottom < 120;
    setShowJump(fromBottom > 600);
    prevHeight.current = el.scrollHeight;
    if (el.scrollTop < 120 && state?.hasMore && !state.loading) void loadOlder(conversationId);
    if (stick.current && document.visibilityState === 'visible') markRead(conversationId);
  };

  const scrollToMessage = (id: string) => {
    const node = ref.current?.querySelector(`[data-mid="${id}"]`);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      node.animate(
        [{ background: 'color-mix(in oklch, var(--primary) 18%, transparent)' }, { background: 'transparent' }],
        { duration: 1200 },
      );
    }
  };

  // Day separators + grouping of consecutive messages from the same sender.
  const rows = useMemo(() => {
    const out: { m: MessageDto; newDay: boolean; grouped: boolean }[] = [];
    let prevDay = '';
    let prev: MessageDto | null = null;
    for (const m of items) {
      const day = dayjs(m.createdAt).format('YYYY-MM-DD');
      const newDay = day !== prevDay;
      const grouped =
        !newDay &&
        prev !== null &&
        prev.senderId === m.senderId &&
        prev.type !== 'system' &&
        prev.type !== 'call' &&
        +new Date(m.createdAt) - +new Date(prev.createdAt) < GROUP_WINDOW_MS;
      out.push({ m, newDay, grouped });
      prevDay = day;
      prev = m;
    }
    return out;
  }, [items]);

  return (
    <div className="relative min-h-0 flex-1">
    <div
      className="chat-backdrop absolute inset-0 overflow-y-auto overscroll-contain scrollbar-thin"
      ref={ref}
      onScroll={onScroll}
      data-testid="messages"
    >
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end px-3 py-4 md:px-6">
      {state?.loading && (
        <div className="flex justify-center py-2">
          <Spinner className="size-5 text-muted-foreground" />
        </div>
      )}
      {!state?.hasMore && items.length > 0 && <DayPill>{t('chat.beginning')}</DayPill>}
      {rows.map(({ m, newDay, grouped }) => {
        return (
          <Fragment key={m.id}>
            {newDay && <DayPill sticky>{dayLabel(m.createdAt, t)}</DayPill>}
            <MessageBubble
              m={m}
              conversationType={conv.type}
              isMe={m.senderId === userId}
              canModerate={conv.type !== 'direct' && conv.myRole === 'admin'}
              grouped={grouped}
              tick={m.senderId === userId ? tickFor(m) : undefined}
              onReply={onReply}
              onEdit={onEdit}
              onJump={scrollToMessage}
            />
          </Fragment>
        );
      })}
      {outbox?.map((o) => <PendingBubble key={o.uid} item={o} />)}
      </div>
    </div>
      {showJump && (
        <Button
          variant="outline"
          size="icon-lg"
          className="absolute end-4 bottom-4 z-10 size-10 rounded-full bg-background shadow-md"
          onClick={() => ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' })}
          aria-label={t('chat.jumpToLatest')}
          data-testid="jump-latest"
        >
          <ArrowDownIcon />
        </Button>
      )}
    </div>
  );
}

