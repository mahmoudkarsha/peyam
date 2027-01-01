import { cn } from "cn";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { CallMessage, targetOfConversation } from "@/features/calls";
import { PersonAvatar, usePreviewText } from "@/features/conversations";
import type { Conversation, Message } from "../data/types";
import { tickOf, type Row } from "../domain/timeline";
import { Attachment } from "./attachment";
import { Bubble } from "./bubble";
import { DayLine } from "./day-line";
import { MessageMenu, type MessageHandlers } from "./message-menu";
import { MessageMeta } from "./message-meta";
import { MessageText } from "./message-text";

/** What one message of the list needs. */
export interface ItemProps extends MessageHandlers {
  row: Row<Message>;
  conversation: Conversation;
  me: string;
  onJump: (id: string) => void;
}

/** One message of the history with its day. Only those on the screen are drawn. */
export const MessageItem = memo(function MessageItem(props: ItemProps) {
  const { t } = useTranslation();
  const { row, me, conversation } = props;
  const { message, startsDay, isGrouped } = row;
  const isOwn = message.sender.userId === me;
  return (
    <li
      data-mid={message.id}
      tabIndex={-1}
      className={cn(
        "rounded-lg outline-none [contain-intrinsic-size:auto_4rem] [content-visibility:auto] focus-visible:ring-2 focus-visible:ring-ring data-[jumped=true]:bg-accent",
        isGrouped ? "pt-0.5" : "pt-3",
      )}
    >
      {startsDay && <DayLine moment={message.createdAt} />}
      {message.type === "CALL" ? (
        <CallMessage
          message={message}
          isOwn={isOwn}
          target={targetOfConversation(conversation, t("calls.unknown"))}
        />
      ) : (
        <MessageRow {...props} isOwn={isOwn} />
      )}
    </li>
  );
});

function MessageRow({
  row: { message, isGrouped },
  conversation,
  onJump,
  onReply,
  onEdit,
  isOwn,
}: ItemProps & { isOwn: boolean }) {
  const isGroup = conversation.type !== "DIRECT";
  const isDeleted = message.deletedAt !== undefined;
  const canModerate = isGroup && conversation.myRole === "ADMIN";
  return (
    <div
      className={cn("group flex items-end gap-1", isOwn && "flex-row-reverse")}
    >
      {isGroup && !isOwn && (
        <div className="w-8 shrink-0 self-start">
          {!isGrouped && <PersonAvatar person={message.sender} />}
        </div>
      )}
      <Body
        message={message}
        conversation={conversation}
        isOwn={isOwn}
        isGrouped={isGrouped}
        onJump={onJump}
      />
      {!isDeleted && (
        <MessageMenu
          message={message}
          isOwn={isOwn}
          canDelete={isOwn || canModerate}
          onReply={onReply}
          onEdit={onEdit}
        />
      )}
    </div>
  );
}

function Body({
  message,
  conversation,
  isOwn,
  isGrouped,
  onJump,
}: {
  message: Message;
  conversation: Conversation;
  isOwn: boolean;
  isGrouped: boolean;
  onJump: (id: string) => void;
}) {
  const isGroup = conversation.type !== "DIRECT";
  const isDeleted = message.deletedAt !== undefined;
  const showsName = !isOwn && !isGrouped && isGroup;
  return (
    <div className="max-w-[min(85%,34rem)] min-w-0">
      <Bubble isOwn={isOwn} isQuiet={isDeleted || message.type === "LIKE"}>
        {showsName && (
          <p className="truncate text-xs font-semibold">
            <bdi>{message.sender.name}</bdi>
          </p>
        )}
        {!isOwn && !showsName && (
          <span className="sr-only">{message.sender.name}</span>
        )}
        <Content message={message} onJump={onJump} />
        <MessageMeta
          createdAt={message.createdAt}
          isEdited={message.editedAt !== undefined && !isDeleted}
          tick={
            isOwn && !isDeleted
              ? tickOf(message.number, conversation)
              : undefined
          }
        />
      </Bubble>
    </div>
  );
}

function Content({
  message,
  onJump,
}: {
  message: Message;
  onJump: (id: string) => void;
}) {
  const { t } = useTranslation();
  if (message.deletedAt !== undefined)
    return <p className="text-sm italic">{t("messages.deleted")}</p>;
  return (
    <>
      {message.replyTo && <Quote quote={message.replyTo} onJump={onJump} />}
      {message.type === "LIKE" ? (
        <p role="img" aria-label={t("messages.liked")} className="text-5xl">
          👍
        </p>
      ) : (
        <Attachment message={message} />
      )}
      {message.text !== undefined && <MessageText text={message.text} />}
    </>
  );
}

function Quote({
  quote,
  onJump,
}: {
  quote: NonNullable<Message["replyTo"]>;
  onJump: (id: string) => void;
}) {
  const { t } = useTranslation();
  const preview = usePreviewText();
  // Without a sender it was deleted, or is from before the reader joined.
  const text = quote.sender
    ? (quote.text ?? preview(quote as unknown as Message, ""))
    : t("messages.quoteGone");
  return (
    <button
      type="button"
      className="block w-full min-w-32 rounded-lg border-s-4 border-current bg-background/20 px-2 py-1 text-start text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => {
        onJump(quote.id);
      }}
    >
      <span className="sr-only">{t("messages.goToQuoted")}</span>
      {quote.sender && (
        <bdi className="block truncate font-semibold">{quote.sender.name}</bdi>
      )}
      <span dir="auto" className="block truncate">
        {text}
      </span>
    </button>
  );
}
