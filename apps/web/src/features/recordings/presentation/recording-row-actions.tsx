import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { EllipsisIcon, PlayIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { can, useUser } from "@/features/authentication";
import { errorText } from "@/shared/errors/error-text";
import {
  askForLink,
  type Recording,
  useDelete,
} from "../data/recording-queries";
import { actionsFor, type RecordingActions } from "../domain/recording";
import { PlayerDialog } from "./player-dialog";

/** What can be done with one recording: playing it, and the rest behind a button. */
export function RecordingRowActions({
  recording,
  onSameConversation,
}: {
  recording: Recording;
  onSameConversation: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const { data: user } = useUser();
  const [open, setOpen] = useState<"player" | "delete">();
  const close = () => {
    setOpen(undefined);
  };
  const date = format.dateTime(recording.startedAt);
  const actions = actionsFor(recording.status, can(user, "recording:delete"));
  return (
    <span className="inline-flex gap-1">
      {actions.open && (
        <PlayButton
          date={date}
          onPress={() => {
            setOpen("player");
          }}
        />
      )}
      <MoreMenu
        recording={recording}
        actions={actions}
        label={t("recordings.more", { date })}
        onSameConversation={onSameConversation}
        onDelete={() => {
          setOpen("delete");
        }}
      />
      {open === "player" && (
        <PlayerDialog recording={recording} onClose={close} />
      )}
      <DeleteQuestion
        recording={recording}
        date={date}
        isOpen={open === "delete"}
        onClose={close}
      />
    </span>
  );
}

function PlayButton({ date, onPress }: { date: string; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={t("recordings.playDate", { date })}
      onClick={onPress}
    >
      <PlayIcon aria-hidden />
    </Button>
  );
}

interface MoreMenuProps {
  recording: Recording;
  actions: RecordingActions;
  label: string;
  onSameConversation: () => void;
  onDelete: () => void;
}

function MoreMenu({ label, ...items }: MoreMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={label} />}
      >
        <EllipsisIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <MenuItems {...items} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuItems({
  recording,
  actions,
  onSameConversation,
  onDelete,
}: Omit<MoreMenuProps, "label">) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <>
      {actions.open && (
        <DropdownMenuItem
          onClick={() => {
            download(recording.id).catch((error: unknown) => {
              toast.error(errorText(t, error));
            });
          }}
        >
          {t("recordings.download")}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem
        onClick={() => {
          void navigate(`/recordings/accesses?recordingId=${recording.id}`);
        }}
      >
        {t("recordings.whoOpened")}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onSameConversation}>
        {t("recordings.sameConversation")}
      </DropdownMenuItem>
      {actions.delete && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            {t("recordings.delete")}
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}

/** Asks for the link at this moment, and lets the browser save the file. A page that went wrong never takes this one's place. */
async function download(recordingId: string): Promise<void> {
  const { url } = await askForLink(recordingId, "DOWNLOAD");
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.click();
}

function DeleteQuestion({
  recording,
  date,
  isOpen,
  onClose,
}: {
  recording: Recording;
  date: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const remove = useDelete();
  return (
    <ConfirmDialog
      open={isOpen}
      onOpenChange={(stays) => {
        if (!stays) onClose();
      }}
      title={t("recordings.deleteTitle")}
      description={t("recordings.deleteText", { date })}
      confirmLabel={t("recordings.delete")}
      onConfirm={async () => {
        try {
          await remove.mutateAsync({ recordingId: recording.id });
          toast.success(t("recordings.deleted"));
        } catch (error) {
          toast.error(errorText(t, error));
          throw error;
        }
      }}
    />
  );
}
