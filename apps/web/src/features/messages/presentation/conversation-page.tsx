import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { MessageCircleIcon, UploadIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { useUser } from "@/features/authentication";
import {
  InfoSheet,
  useConversation,
  usePreviewText,
  useTitle,
} from "@/features/conversations";
import { ReadOnlyHint, useIsReadOnly } from "@/features/plan";
import type { Conversation, Message } from "../data/types";
import { BackToChats, ChatHeader } from "./chat-header";
import { Composer } from "./composer";
import { ExportButton } from "./export-button";
import { MessageList } from "./message-list";
import { useFileDrop } from "./use-file-drop";
import { useSendFiles } from "./use-send";

/** `/chats/:conversationId`. On a phone it takes the whole screen, with an arrow back. */
export function ConversationPage() {
  const { t } = useTranslation();
  const { conversationId = "" } = useParams();
  const list = useConversation(conversationId);
  const { data: user } = useUser();
  return (
    <>
      <title>{t("chats.conversation")}</title>
      {list.conversation ? (
        <OpenConversation
          // A new conversation starts with an empty reply, edit and sheet.
          key={conversationId}
          conversation={list.conversation}
          me={user?.id ?? ""}
        />
      ) : (
        <Missing list={list} />
      )}
    </>
  );
}

function Missing({ list }: { list: ReturnType<typeof useConversation> }) {
  const { t } = useTranslation();
  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-1 border-b bg-background px-2 md:px-4">
        <BackToChats />
        <h1 className="truncate font-semibold tracking-tight">
          {t("chats.conversation")}
        </h1>
      </header>
      {list.isPending && <LoadingView />}
      {list.isError && !list.data && (
        <div className="px-4">
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        </div>
      )}
      {list.data && (
        <div className="grid flex-1 content-center">
          <EmptyState
            icon={MessageCircleIcon}
            title={t("chats.gone")}
            description={t("chats.goneText")}
          />
        </div>
      )}
    </>
  );
}

function OpenConversation({
  conversation,
  me,
}: {
  conversation: Conversation;
  me: string;
}) {
  const [isInfoOpen, setInfoOpen] = useState(false);
  const writing = useWriting();
  const { replyTo, done } = writing;
  const send = useSendFiles(conversation.id, replyTo, done);
  const isReadOnly =
    conversation.type === "CHANNEL" && conversation.myRole === "MEMBER";
  const hasEnded = useIsReadOnly();
  const drop = useFileDrop(isReadOnly || hasEnded ? undefined : send);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...drop.handlers}>
      <ChatHeader
        conversation={conversation}
        onInfo={() => {
          setInfoOpen(true);
        }}
      />
      <MessageList
        conversation={conversation}
        me={me}
        onReply={
          hasEnded || conversation.type === "CHANNEL"
            ? undefined
            : writing.reply
        }
        onEdit={hasEnded ? undefined : writing.edit}
      />
      <Footer
        hasEnded={hasEnded}
        isReadOnly={isReadOnly}
        conversationId={conversation.id}
        writing={writing}
        onFiles={send}
      />
      {drop.isOver && <DropHint />}
      <Info
        conversation={conversation}
        me={me}
        open={isInfoOpen}
        onOpenChange={setInfoOpen}
      />
    </div>
  );
}

/** Where one writes, or why one can't. */
function Footer({
  hasEnded,
  isReadOnly,
  conversationId,
  writing: { replyTo, editing, done },
  onFiles,
}: {
  hasEnded: boolean;
  isReadOnly: boolean;
  conversationId: string;
  writing: ReturnType<typeof useWriting>;
  onFiles: ReturnType<typeof useSendFiles>;
}) {
  if (hasEnded)
    return (
      <ReadOnlyHint className="shrink-0 border-t bg-background px-4 py-3 text-center text-sm text-muted-foreground" />
    );
  if (isReadOnly) return <ReadOnly />;
  return (
    <Composer
      conversationId={conversationId}
      replyTo={replyTo}
      editing={editing}
      onDone={done}
      onFiles={onFiles}
    />
  );
}

/** The information about the conversation, with saving it as a file. */
function Info(props: {
  conversation: Conversation;
  me: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const title = useTitle()(props.conversation);
  return (
    <InfoSheet
      {...props}
      actions={<ExportButton conversation={props.conversation} title={title} />}
    />
  );
}

/** Which message is answered or changed. */
function useWriting() {
  const preview = usePreviewText();
  const [replied, setReplied] = useState<Message>();
  const [editing, setEditing] = useState<Message>();
  const reply = useCallback((message: Message) => {
    setEditing(undefined);
    setReplied(message);
  }, []);
  const edit = useCallback((message: Message) => {
    setReplied(undefined);
    setEditing(message);
  }, []);
  const done = useCallback(() => {
    setReplied(undefined);
    setEditing(undefined);
  }, []);
  const replyTo = replied && {
    id: replied.id,
    name: replied.sender.name,
    text: preview(replied, ""),
  };
  return { replyTo, editing, reply, edit, done };
}

function ReadOnly() {
  const { t } = useTranslation();
  return (
    <p className="shrink-0 border-t bg-background px-4 py-3 text-center text-sm text-muted-foreground">
      {t("messages.channelReadOnly")}
    </p>
  );
}

function DropHint() {
  const { t } = useTranslation();
  return (
    <div className="pointer-events-none absolute inset-3 z-30 grid place-content-center justify-items-center gap-2 rounded-3xl border-2 border-dashed border-primary bg-background/90 text-primary">
      <UploadIcon aria-hidden className="size-8" />
      <span className="font-semibold">{t("messages.drop")}</span>
    </div>
  );
}
