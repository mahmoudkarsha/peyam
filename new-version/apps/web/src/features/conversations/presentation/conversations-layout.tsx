import { cn } from "cn";
import { Outlet, useParams } from "react-router";
import { ConversationList } from "./conversation-list";

/**
 * The list of conversations beside the open one. A phone has room for one of them: the list, and the conversation in its place once
 * one is open.
 */
export function ConversationsLayout() {
  const openId = useParams()["conversationId"];
  const isOpen = openId !== undefined;
  return (
    <div
      className={cn(
        "flex h-[calc(100dvh-3.5rem)] min-h-0 md:h-[calc(100dvh-4.5rem)]",
        isOpen && "max-md:h-dvh",
      )}
    >
      <section
        className={cn(
          "flex min-h-0 w-full shrink-0 flex-col md:w-80 md:border-e lg:w-96",
          isOpen && "max-md:hidden",
        )}
      >
        <ConversationList isHeading={!isOpen} />
      </section>
      <div
        className={cn(
          "chat-backdrop flex min-h-0 min-w-0 flex-1 flex-col md:rounded-ee-xl",
          !isOpen && "max-md:hidden",
        )}
      >
        <Outlet />
      </div>
    </div>
  );
}
