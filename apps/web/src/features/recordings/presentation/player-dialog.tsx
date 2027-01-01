import { useFormat } from "@newstarters/talk-ui/format/use-format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@newstarters/talk-ui/primitives/dialog";
import { FieldError } from "@newstarters/talk-ui/primitives/field";
import { Spinner } from "@newstarters/talk-ui/primitives/spinner";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import type { Recording } from "../data/recording-queries";
import { usePlayer, type Player } from "./use-player";

/** Plays a recording. Opening it is written down, which it says. */
export function PlayerDialog({
  recording,
  onClose,
}: {
  recording: Recording;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const player = usePlayer(recording.id);
  const title = t("recordings.playing", {
    date: format.dateTime(recording.startedAt),
  });
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("recordings.playingText")}</DialogDescription>
        </DialogHeader>
        <PlayerView
          player={player}
          label={title}
          isSound={
            recording.contentType?.startsWith("audio/") ?? !recording.video
          }
        />
      </DialogContent>
    </Dialog>
  );
}

function PlayerView({
  player,
  label,
  isSound,
}: {
  player: Player;
  label: string;
  isSound: boolean;
}) {
  const { t } = useTranslation();
  if (player.error !== undefined)
    return <FieldError>{errorText(t, player.error)}</FieldError>;
  if (player.isBroken) return <FieldError>{t("recordings.broken")}</FieldError>;
  if (player.url === undefined)
    return (
      <div className="grid min-h-24 place-items-center">
        <Spinner />
      </div>
    );
  const common = {
    src: player.url,
    controls: true,
    autoPlay: true,
    "aria-label": label,
    // Saving the file is another use, which is written down as such.
    controlsList: "nodownload",
    onError: (event: { currentTarget: HTMLMediaElement }) => {
      player.onError(event.currentTarget);
    },
    onLoadedMetadata: (event: { currentTarget: HTMLMediaElement }) => {
      player.onLoaded(event.currentTarget);
    },
  };
  return isSound ? (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- a recorded call has no captions
    <audio {...common} className="w-full" />
  ) : (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- a recorded call has no captions
    <video {...common} playsInline className="max-h-[70svh] w-full" />
  );
}
