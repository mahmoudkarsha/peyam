import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { Input } from "@newstarters/talk-ui/primitives/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@newstarters/talk-ui/primitives/tabs";
import { MessagesSquareIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useUser } from "@/features/authentication";
import { PlanNotices, useIsReadOnly } from "@/features/plan";
import { useConversations } from "../data/conversation-queries";
import { usePresences } from "../data/member-queries";
import { matching } from "../domain/conversation";
import { ContactsPanel } from "./contacts-panel";
import { ConversationItem } from "./conversation-item";
import { LiveStatus } from "./live-status";
import { NewMenu } from "./new-menu";

/** The list of chats with its search, and the own contacts. */
export function ConversationList({
  isHeading,
}: {
  /** Whether the list names the page. An open conversation does it itself. */
  isHeading: boolean;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("chats");
  return (
    <>
      <ListHeader isHeading={isHeading} />
      <div className="px-2 py-2">
        <Input
          type="search"
          aria-label={t("chats.search")}
          placeholder={t("chats.search")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(String(value));
        }}
        className="min-h-0 flex-1"
      >
        <TabsList className="mx-2">
          <TabsTrigger value="chats">{t("chats.title")}</TabsTrigger>
          <TabsTrigger value="contacts">{t("contacts.title")}</TabsTrigger>
        </TabsList>
        <TabsContent value="chats" className="min-h-0 overflow-y-auto">
          <Chats query={query} />
        </TabsContent>
        <TabsContent value="contacts" className="min-h-0 overflow-y-auto">
          <ContactsPanel query={query} />
        </TabsContent>
      </Tabs>
    </>
  );
}

/** The title with its menu, and what is wrong just now. */
function ListHeader({ isHeading }: { isHeading: boolean }) {
  const { t } = useTranslation();
  const Heading = isHeading ? "h1" : "h2";
  const isReadOnly = useIsReadOnly();
  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <Heading className="text-lg font-semibold tracking-tight">
          {t("chats.title")}
        </Heading>
        {!isReadOnly && <NewMenu />}
      </header>
      <LiveStatus />
      <div className="px-2 empty:hidden">
        <PlanNotices />
      </div>
    </>
  );
}

function Chats({ query }: { query: string }) {
  const { t } = useTranslation();
  const { data: user } = useUser();
  const list = useConversations();
  const others = (list.data ?? []).flatMap((each) =>
    each.otherMember ? [each.otherMember.userId] : [],
  );
  const presences = usePresences(others);

  if (list.isPending) return <LoadingView />;
  if (!list.data)
    return (
      <div className="px-4">
        <LoadError error={list.error} onRetry={() => void list.refetch()} />
      </div>
    );
  const shown = matching(list.data, query);
  if (list.data.length === 0)
    return (
      <EmptyState
        icon={MessagesSquareIcon}
        title={t("chats.empty")}
        description={t("chats.emptyText")}
      />
    );
  if (shown.length === 0)
    return <p className="p-4 text-center text-sm">{t("chats.noResults")}</p>;
  return (
    <ul className="grid grid-cols-1 gap-0.5 px-2 pb-2">
      {shown.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          me={user?.id ?? ""}
          isOnline={
            presences.data?.get(conversation.otherMember?.userId ?? "")
              ?.online ?? false
          }
        />
      ))}
    </ul>
  );
}
