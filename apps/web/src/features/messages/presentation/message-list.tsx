import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { Spinner } from "@newstarters/talk-ui/primitives/spinner";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownIcon } from "lucide-react";
import { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Conversation, Message } from "../data/types";
import { useHistory } from "../data/history";
import { useOutbox } from "../data/outbox";
import { markRead, setReading } from "../data/receipts";
import { rowsOf } from "../domain/timeline";
import { MessageItem } from "./message-item";
import type { MessageHandlers } from "./message-menu";
import { PendingItem } from "./pending-item";
import { useJump } from "./use-jump";
import { useScroll } from "./use-scroll";

/** The history of a conversation, the oldest on top, and what waits to be sent at the end. */
export function MessageList({
  conversation,
  me,
  onReply,
  onEdit,
}: MessageHandlers & { conversation: Conversation; me: string }) {
  const { t } = useTranslation();
  const history = useHistory(conversation.id);
  const { waiting, rows, scroll } = useListed(conversation, history);
  const jump = useJump(conversation.id, scroll);
  const shared = { conversation, me, onReply, onEdit, onJump: jump };

  if (history.isPending) return <Loading />;
  if (!history.data)
    return (
      <Broken error={history.error} onRetry={() => void history.refetch()} />
    );
  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroll.box}
        onScroll={scroll.onScroll}
        role="region"
        aria-label={t("messages.history")}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrolled by keyboard
        tabIndex={0}
        className="absolute inset-0 overflow-y-auto overscroll-contain outline-none [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <div
          ref={scroll.content}
          className="mx-auto flex min-h-full max-w-3xl flex-col justify-end px-2 py-3 md:px-4"
        >
          <Beginning history={history} />
          {rows.length === 0 && waiting.length === 0 && <NoMessages />}
          <ol>
            {rows.map((row) => (
              <MessageItem key={row.message.id} row={row} {...shared} />
            ))}
            {waiting.map((item) => (
              <PendingItem key={item.id} item={item} />
            ))}
          </ol>
        </div>
      </div>
      {scroll.isFar && <ToLatest onClick={scroll.toEnd} />}
    </div>
  );
}

function useListed(
  conversation: Conversation,
  history: ReturnType<typeof useHistory>,
) {
  const waiting = useOutbox().filter(
    (item) => item.conversationId === conversation.id,
  );
  const items = history.data?.items;
  const rows = useMemo(() => rowsOf(items ?? []), [items]);
  const scroll = useScroll({
    firstNumber: items?.[0]?.number,
    waiting: waiting.length,
    onTop: () => {
      if (history.data?.hasMore && !history.isLoadingOlder)
        void history.loadOlder().catch(() => undefined);
    },
    onEnd: useReading(conversation, items),
  });
  return { waiting, rows, scroll };
}

function Broken({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex-1 px-4">
      <LoadError error={error} onRetry={onRetry} />
    </div>
  );
}

function NoMessages() {
  const { t } = useTranslation();
  return (
    <p className="p-4 text-center text-sm text-muted-foreground">
      {t("chats.noMessages")}
    </p>
  );
}

function ToLatest({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline"
      size="icon"
      className="absolute end-4 bottom-2"
      aria-label={t("messages.toLatest")}
      onClick={onClick}
    >
      <ArrowDownIcon aria-hidden />
    </Button>
  );
}

function Beginning({ history }: { history: ReturnType<typeof useHistory> }) {
  const { t } = useTranslation();
  const { data, isLoadingOlder, loadOlder } = history;
  if (isLoadingOlder)
    return (
      <div className="flex justify-center py-2">
        <Spinner />
      </div>
    );
  if (data?.hasMore)
    return (
      <Button
        variant="ghost"
        className="self-center"
        onClick={() => void loadOlder().catch(() => undefined)}
      >
        {t("messages.older")}
      </Button>
    );
  if (!data?.items.length) return null;
  return (
    <p className="py-2 text-center text-xs text-muted-foreground">
      {t("messages.beginning")}
    </p>
  );
}

/** It takes the room of the messages, so that the field to write in stands where it stays. */
function Loading() {
  return (
    <div className="flex-1">
      <LoadingView />
    </div>
  );
}

/** While the end is on the screen, what arrives is read. */
function useReading(
  conversation: Conversation,
  items: readonly Message[] | undefined,
) {
  const client = useQueryClient();
  const { id, lastNumber, unreadCount } = conversation;
  const isLoaded = items !== undefined;
  const read = useCallback(
    (isAtEnd: boolean) => {
      setReading(isAtEnd ? id : undefined);
      if (isAtEnd && document.visibilityState === "visible")
        markRead(client, conversation);
    },
    [client, conversation, id],
  );

  useEffect(() => {
    if (!isLoaded) return;
    read(true);
    const look = () => {
      read(true);
    };
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      setReading(undefined);
    };
    // Also when a new message came while the conversation is open.
  }, [isLoaded, id, lastNumber, unreadCount]); // oxlint-disable-line react/exhaustive-deps
  return read;
}
