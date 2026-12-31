import { EmptyState } from "@peyam/ui/components/empty-state";
import { cn } from "cn";
import { MessagesSquareIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Outlet, useParams } from "react-router";

/**
 * The list of conversations beside the open one. A phone has room for one of them: the list, and the conversation in its place once
 * one is open.
 */
export function ConversationsLayout() {
  const isOpen = useParams()["conversationId"] !== undefined;
  return (
    <div className="flex min-h-0 flex-1">
      <section
        className={cn(
          "flex w-full shrink-0 flex-col md:w-80 md:border-e lg:w-96",
          isOpen && "max-md:hidden",
        )}
      >
        <ConversationList isHeading={!isOpen} />
      </section>
      <div
        className={cn(
          "chat-backdrop flex min-w-0 flex-1 flex-col md:rounded-ee-xl",
          !isOpen && "max-md:hidden",
        )}
      >
        <Outlet />
      </div>
    </div>
  );
}

/** The place of the list. The feature that writes it brings the search, the filters and the button for a new chat. */
function ConversationList({
  isHeading,
}: {
  /** Whether the list names the page. An open conversation does it itself. */
  isHeading: boolean;
}) {
  const { t } = useTranslation();
  const Heading = isHeading ? "h1" : "h2";
  return (
    <>
      <header className="flex h-14 shrink-0 items-center px-4">
        <Heading className="text-lg font-semibold tracking-tight">
          {t("chats.title")}
        </Heading>
      </header>
      <EmptyState
        icon={MessagesSquareIcon}
        title={t("chats.empty")}
        description={t("chats.emptyText")}
      />
    </>
  );
}
