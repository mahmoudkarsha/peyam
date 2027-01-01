import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { ArrowLeftIcon, BellRingIcon, InfoIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CallButtons, targetOfConversation } from "@/features/calls";
import {
  ConversationAvatar,
  usePresenceLabel,
  usePresences,
  useTitle,
  useTyping,
} from "@/features/conversations";
import { errorText } from "@/shared/errors/error-text";
import type { Conversation } from "../data/types";
import { usePoke } from "../data/message-actions";

/** Who the conversation is with, what they do now, and the way to its information. */
export function ChatHeader({
  conversation,
  onInfo,
}: {
  conversation: Conversation;
  onInfo: () => void;
}) {
  const { t } = useTranslation();
  const title = useTitle()(conversation);
  const other = conversation.otherMember?.userId;
  const presences = usePresences(other === undefined ? [] : [other]);
  const presence = presences.data?.get(other ?? "");
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b bg-background px-2 md:px-4">
      <BackToChats />
      <ConversationAvatar
        conversation={conversation}
        name={title}
        isOnline={presence?.online ?? false}
      />
      <button
        type="button"
        onClick={onInfo}
        className="grid grid-cols-1 min-w-0 flex-1 rounded-lg px-1 text-start outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <h1 className="truncate font-semibold tracking-tight">
          <bdi>{title}</bdi>
        </h1>
        <StatusLine conversation={conversation} />
      </button>
      <CallButtons
        target={targetOfConversation(conversation, t("calls.unknown"))}
        isChannel={conversation.type === "CHANNEL"}
      />
      {conversation.type === "DIRECT" && (
        <PokeButton conversationId={conversation.id} />
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("chats.info")}
        onClick={onInfo}
      >
        <InfoIcon aria-hidden />
      </Button>
    </header>
  );
}

/** The way back to the list, on a phone. */
export function BackToChats() {
  const { t } = useTranslation();
  return (
    <span className="md:hidden">
      <ButtonLink
        to="/chats"
        variant="ghost"
        size="icon"
        aria-label={t("chats.back")}
      >
        <ArrowLeftIcon aria-hidden className="rtl:rotate-180" />
      </ButtonLink>
    </span>
  );
}

function StatusLine({ conversation }: { conversation: Conversation }) {
  const { t } = useTranslation();
  const typing = useTyping(conversation.id);
  const presenceLabel = usePresenceLabel();
  const other = conversation.otherMember?.userId;
  const presences = usePresences(other === undefined ? [] : [other]);
  const first = typing[0];
  const text = () => {
    if (first)
      return conversation.type === "DIRECT"
        ? t("chats.typing")
        : t("chats.userTyping", { name: first.name });
    if (conversation.type === "DIRECT")
      return presenceLabel(presences.data?.get(other ?? ""));
    return t(
      conversation.type === "CHANNEL" ? "chats.subscribers" : "chats.members",
      { count: conversation.memberCount },
    );
  };
  return (
    <span
      aria-live="polite"
      className={
        first
          ? "truncate text-xs text-primary"
          : "truncate text-xs text-muted-foreground"
      }
    >
      {text()}
    </span>
  );
}

function PokeButton({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const poke = usePoke(conversationId);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t("messages.poke")}
      disabled={poke.isPending}
      onClick={() => {
        poke.mutate(undefined, {
          onSuccess: () => toast.success(t("messages.poked")),
          onError: (error) => toast.error(errorText(t, error)),
        });
      }}
    >
      <BellRingIcon aria-hidden />
    </Button>
  );
}
