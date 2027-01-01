import { Button } from "@newstarters/talk-ui/primitives/button";
import { DownloadIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import { useExport } from "../data/message-actions";
import type { Conversation } from "../data/types";

/** Saves the messages of a conversation as a file. */
export function ExportButton({
  conversation,
  title,
}: {
  conversation: Conversation;
  title: string;
}) {
  const { t } = useTranslation();
  const save = useExport(conversation, title);
  return (
    <Button
      variant="outline"
      disabled={save.isPending}
      onClick={() => {
        save.mutate(undefined, {
          onError: (error) => toast.error(errorText(t, error)),
        });
      }}
    >
      <DownloadIcon aria-hidden /> {t("messages.export")}
    </Button>
  );
}
