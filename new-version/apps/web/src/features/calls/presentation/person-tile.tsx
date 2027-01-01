import { cn } from "cn";
import { AudioLinesIcon, MicOffIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Tile } from "../domain/media";
import { CallPersonAvatar } from "./call-avatar";
import { VideoView } from "./video-view";

/** Somebody in the call, or their screen: the picture or the avatar, the name, and whether they are heard. */
export function PersonTile({
  tile,
  className,
}: {
  tile: Tile;
  className?: string;
}) {
  const { t } = useTranslation();
  const { person, picture, isMe, isScreen, isSpeaking } = tile;
  const name = person.name || t("calls.unknown");
  return (
    <figure
      className={cn(
        "relative flex min-h-24 min-w-0 items-center justify-center overflow-hidden rounded-xl bg-card ring-2",
        isSpeaking ? "ring-online" : "ring-transparent",
        className,
      )}
    >
      {picture ? (
        <div className="absolute inset-0">
          <VideoView
            picture={picture}
            label={t(isScreen ? "calls.screenOf" : "calls.cameraOf", { name })}
            isMirrored={isMe && !isScreen}
            isWhole={isScreen}
          />
        </div>
      ) : (
        <span className="scale-200">
          <CallPersonAvatar person={{ ...person, name }} />
        </span>
      )}
      <figcaption className="absolute start-2 bottom-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-md bg-background/80 px-2 py-1 text-xs font-medium">
        <span className="truncate">
          <bdi>{isMe ? t("calls.you") : name}</bdi>
        </span>
        <Hearing tile={tile} />
      </figcaption>
    </figure>
  );
}

function Hearing({ tile }: { tile: Tile }) {
  const { t } = useTranslation();
  if (tile.isMuted)
    return (
      <>
        <MicOffIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="sr-only">{t("calls.muted")}</span>
      </>
    );
  if (!tile.isSpeaking) return null;
  return (
    <>
      <AudioLinesIcon aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">{t("calls.speaks")}</span>
    </>
  );
}
