import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import {
  CopyIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  ReplyIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import type { Message } from "../data/types";
import { useDeleteMessage } from "../data/message-actions";

/** What may be done with a message. */
export interface MessageHandlers {
  /** Missing in a channel, where nobody answers, and while the organization is read-only. */
  onReply?: ((message: Message) => void) | undefined;
  /** Missing while the organization is read-only. */
  onEdit?: ((message: Message) => void) | undefined;
}

/** The menu beside a message: reply, copy, edit and delete, as far as the person may. */
export function MessageMenu({
  message,
  isOwn,
  canDelete,
  onReply,
  onEdit,
}: MessageHandlers & {
  message: Message;
  isOwn: boolean;
  canDelete: boolean;
}) {
  const { t } = useTranslation();
  const [isAsking, setAsking] = useState(false);
  const label = t("messages.actions", { name: message.sender.name });
  const ask = () => {
    setAsking(true);
  };
  return (
    <>
      <div className="shrink-0 self-center text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 has-aria-expanded:opacity-100 pointer-coarse:opacity-100">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label={label}
          >
            <EllipsisVerticalIcon aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align={isOwn ? "end" : "start"}
            className="min-w-40"
          >
            <Items
              message={message}
              isOwn={isOwn}
              onReply={onReply}
              onEdit={onEdit}
            />
            {canDelete && <DeleteItem onClick={ask} />}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <DeleteDialog
        message={message}
        open={isAsking}
        onOpenChange={setAsking}
      />
    </>
  );
}

function Items({
  message,
  isOwn,
  onReply,
  onEdit,
}: MessageHandlers & { message: Message; isOwn: boolean }) {
  const { t } = useTranslation();
  const { text } = message;
  const copy = async () => {
    await navigator.clipboard.writeText(text ?? "");
    toast.success(t("messages.copied"));
  };
  return (
    <>
      {onReply && (
        <DropdownMenuItem
          onClick={() => {
            onReply(message);
          }}
        >
          <ReplyIcon aria-hidden className="rtl:-scale-x-100" />{" "}
          {t("messages.reply")}
        </DropdownMenuItem>
      )}
      {text !== undefined && (
        <DropdownMenuItem onClick={() => void copy()}>
          <CopyIcon aria-hidden /> {t("messages.copy")}
        </DropdownMenuItem>
      )}
      {onEdit && isOwn && message.type === "TEXT" && (
        <DropdownMenuItem
          onClick={() => {
            onEdit(message);
          }}
        >
          <PencilIcon aria-hidden /> {t("messages.edit")}
        </DropdownMenuItem>
      )}
    </>
  );
}

function DeleteDialog({
  message,
  open,
  onOpenChange,
}: {
  message: Message;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const remove = useDeleteMessage();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("messages.deleteTitle")}
      description={t("messages.deleteText")}
      confirmLabel={t("messages.delete")}
      onConfirm={async () => {
        try {
          await remove.mutateAsync(message);
        } catch (error) {
          toast.error(errorText(t, error));
          throw error;
        }
      }}
    />
  );
}

function DeleteItem({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <DropdownMenuItem variant="destructive" onClick={onClick}>
      <Trash2Icon aria-hidden /> {t("messages.delete")}
    </DropdownMenuItem>
  );
}
