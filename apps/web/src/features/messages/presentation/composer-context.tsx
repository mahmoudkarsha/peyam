import { Button } from "@newstarters/talk-ui/primitives/button";
import { PencilIcon, ReplyIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Message } from "../data/types";
import type { OutboxItem } from "../domain/outbox";

/** Which message is being changed or answered. */
export function ComposerContext({
  editing,
  replyTo,
  onCancel,
}: {
  editing: Message | undefined;
  replyTo: OutboxItem["replyTo"];
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  if (!editing && !replyTo) return null;
  const Icon = editing ? PencilIcon : ReplyIcon;
  return (
    <div className="flex items-center gap-3 border-b bg-muted/50 px-4 py-2">
      <Icon
        aria-hidden
        className="size-4 shrink-0 text-primary rtl:-scale-x-100"
      />
      <div className="min-w-0 flex-1 border-s-2 border-primary ps-2">
        <p className="text-xs font-semibold text-primary">
          {editing
            ? t("messages.editing")
            : t("messages.replyingTo", { name: replyTo?.name ?? "" })}
        </p>
        <p dir="auto" className="truncate text-sm text-muted-foreground">
          {editing ? editing.text : replyTo?.text}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("messages.cancel")}
        onClick={onCancel}
      >
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}
