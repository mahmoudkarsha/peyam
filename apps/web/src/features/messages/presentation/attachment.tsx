import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@newstarters/talk-ui/primitives/dialog";
import { DownloadIcon, FileIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { contentUrl } from "@/features/conversations";
import { VoicePlayer } from "@/features/voice-notes";
import { errorText } from "@/shared/errors/error-text";
import { goOnWithNewLink, noteStart } from "@/shared/media/expired-link";
import type { Message, MessageFile } from "../data/types";
import { loadSound, useDownload } from "../data/message-actions";

/** The file of a message: a picture, a sound, a video, or a card to download. */
export function Attachment({ message }: { message: Message }) {
  const { file, type, id } = message;
  if (!file) return null;
  if (type === "IMAGE") return <Picture file={file} />;
  if (type === "VOICE" || type === "AUDIO")
    return <Sound messageId={id} file={file} />;
  if (type === "VIDEO")
    return (
      // oxlint-disable-next-line jsx-a11y/media-has-caption -- a video of a person has no captions
      <video
        src={contentUrl(file.id)}
        controls
        preload="metadata"
        aria-label={file.name}
        className="max-h-80 w-full max-w-sm rounded-lg"
        onLoadedMetadata={(event) => {
          noteStart(event.currentTarget);
        }}
        onError={(event) => {
          goOnWithNewLink(event.currentTarget);
        }}
      />
    );
  return <FileCard file={file} />;
}

function Picture({ file }: { file: MessageFile }) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="block overflow-hidden rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
        aria-label={t("messages.openPicture", { name: file.name })}
        onClick={() => {
          setOpen(true);
        }}
      >
        <img
          src={contentUrl(file.id, "MEDIUM")}
          alt=""
          loading="lazy"
          className="h-56 w-64 max-w-full object-cover"
        />
      </button>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="w-auto max-w-[95vw] sm:max-w-[95vw]">
          <DialogTitle>
            <bdi>{file.name}</bdi>
          </DialogTitle>
          <img
            src={contentUrl(file.id, "LARGE")}
            alt={file.name}
            className="max-h-[75dvh] max-w-full rounded-lg object-contain"
          />
          <Download file={file} label={t("messages.download")} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Sound({ messageId, file }: { messageId: string; file: MessageFile }) {
  const load = useCallback(() => loadSound(file.id), [file.id]);
  return <VoicePlayer id={messageId} src={contentUrl(file.id)} load={load} />;
}

function FileCard({ file }: { file: MessageFile }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <div className="flex max-w-xs items-center gap-2 rounded-lg bg-muted p-2 text-foreground">
      <FileIcon aria-hidden className="size-5 shrink-0" />
      <span className="grid grid-cols-1 min-w-0 flex-1">
        <bdi className="truncate text-sm font-medium">{file.name}</bdi>
        <span className="text-xs text-muted-foreground">
          {format.bytes(file.sizeBytes)}
        </span>
      </span>
      <Download
        file={file}
        label={t("messages.downloadNamed", { name: file.name })}
        isIcon
      />
    </div>
  );
}

function Download({
  file,
  label,
  isIcon = false,
}: {
  file: MessageFile;
  label: string;
  isIcon?: boolean;
}) {
  const { t } = useTranslation();
  const download = useDownload();
  const start = () => {
    download.mutate(file.id, {
      onError: (error) => toast.error(errorText(t, error)),
    });
  };
  return (
    <Button
      variant="ghost"
      size={isIcon ? "icon" : "default"}
      aria-label={isIcon ? label : undefined}
      disabled={download.isPending}
      onClick={start}
    >
      <DownloadIcon aria-hidden /> {!isIcon && label}
    </Button>
  );
}
