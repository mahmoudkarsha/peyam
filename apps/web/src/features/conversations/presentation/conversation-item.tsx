import { Badge } from "@newstarters/talk-ui/primitives/badge";
import { cn } from "cn";
import { CircleAlertIcon } from "lucide-react";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import type { Conversation } from "../data/types";
import { useHasFailed, useTyping } from "../data/activity";
import { ConversationAvatar } from "./avatars";
import { NamedLine } from "./named-line";
import { useListTime, usePreviewText, useTitle } from "./use-labels";

interface ItemProps {
  conversation: Conversation;
  me: string;
  isOnline: boolean;
}

/** One row of the list. Only the rows on the screen are drawn. */
export const ConversationItem = memo(function ConversationItem({
  conversation,
  me,
  isOnline,
}: ItemProps) {
  const title = useTitle()(conversation);
  const time = useListTime();
  return (
    <li className="[contain-intrinsic-size:auto_3.75rem] [content-visibility:auto]">
      <NavLink
        to={`/chats/${conversation.id}`}
        className={({ isActive }) =>
          cn(
            "flex min-w-0 items-center gap-3 rounded-lg p-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
            isActive && "bg-accent text-accent-foreground",
          )
        }
      >
        <ConversationAvatar
          conversation={conversation}
          name={title}
          isOnline={isOnline}
        />
        <span className="grid grid-cols-1 min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <bdi className="min-w-0 flex-1 truncate font-medium">{title}</bdi>
            <span className="shrink-0 text-xs text-muted-foreground">
              {time(conversation.lastActivityAt)}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <LastLine conversation={conversation} me={me} />
            <Unread count={conversation.unreadCount} />
          </span>
        </span>
      </NavLink>
    </li>
  );
});

function LastLine({
  conversation,
  me,
}: {
  conversation: Conversation;
  me: string;
}) {
  const { t } = useTranslation();
  const preview = usePreviewText();
  const typing = useTyping(conversation.id);
  const hasFailed = useHasFailed(conversation.id);
  const { lastMessage, type } = conversation;
  const first = typing[0];
  if (first)
    return (
      <span className="min-w-0 flex-1 truncate text-sm text-primary">
        {type === "DIRECT"
          ? t("chats.typing")
          : t("chats.userTyping", { name: first.name })}
      </span>
    );
  // A call and a deleted message say enough without a name.
  const isOwn = lastMessage?.sender.userId === me;
  const says = lastMessage && !lastMessage.deletedAt && !lastMessage.call;
  let sender: string | undefined;
  if (says && isOwn) sender = t("chats.you");
  else if (says && type !== "DIRECT") sender = lastMessage.sender.name;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1 text-sm text-muted-foreground">
      {hasFailed && (
        <>
          <CircleAlertIcon aria-hidden className="size-3.5 text-destructive" />
          <span className="sr-only">{t("chats.notSent")}</span>
        </>
      )}
      <span className="min-w-0 truncate">
        {lastMessage ? (
          <NamedLine name={sender} text={preview(lastMessage, me)} />
        ) : (
          t("chats.noMessages")
        )}
      </span>
    </span>
  );
}

function Unread({ count }: { count: number }) {
  const { t } = useTranslation();
  if (count === 0) return null;
  return (
    <Badge>
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{t("chats.unread", { count })}</span>
    </Badge>
  );
}
