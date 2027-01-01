import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { MessageCircleIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** `/chats`: no conversation is open. A phone shows only the list then. */
export function NoConversationPage() {
  const { t } = useTranslation();
  return (
    <div className="grid flex-1 content-center">
      <title>{t("chats.title")}</title>
      <EmptyState
        icon={MessageCircleIcon}
        title={t("chats.pick")}
        description={t("chats.pickText")}
      />
    </div>
  );
}
