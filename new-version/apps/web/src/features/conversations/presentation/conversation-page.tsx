import { ButtonLink } from "@peyam/ui/components/button-link";
import { EmptyState } from "@peyam/ui/components/empty-state";
import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** `/chats/:conversationId`: the place of the messages. On a phone, the arrow leads back to the list. */
export function ConversationPage() {
  const { t } = useTranslation();
  return (
    <>
      <title>{t("chats.conversation")}</title>
      <header className="flex h-14 shrink-0 items-center gap-1 border-b bg-background px-2 md:px-4">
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
        <h1 className="truncate font-semibold tracking-tight">
          {t("chats.conversation")}
        </h1>
      </header>
      <div className="grid flex-1 content-center">
        <EmptyState
          icon={MessageCircleIcon}
          title={t("chats.noMessages")}
          description={t("chats.noMessagesText")}
        />
      </div>
    </>
  );
}
