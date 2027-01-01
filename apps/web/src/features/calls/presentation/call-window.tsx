import { Button } from "@newstarters/talk-ui/primitives/button";
import { cn } from "cn";
import {
  Maximize2Icon,
  MicIcon,
  MicOffIcon,
  MoveIcon,
  VideoIcon,
  VideoOffIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCallSettings } from "../data/call-queries";
import { toggleCamera, toggleMicrophone } from "../data/own-media";
import type { CallState } from "../domain/call-state";
import { nextCorner, type Corner } from "../domain/grid";
import { mainTile, tilesOf, type MediaView } from "../domain/media";
import { LeaveButton, MediaSwitch } from "./call-controls";
import { CallNotices } from "./call-notices";
import { CallStatus } from "./call-status";
import { PersonTile } from "./person-tile";
import { RecordedBadge } from "./recorded-badge";
import { useBorrowedFocus } from "./use-borrowed-focus";

/** Below the head of a chat, and above the field to write. */
const PLACES: Readonly<Record<Corner, string>> = {
  "top-end": "top-16 end-2",
  "bottom-end": "bottom-20 end-2",
  "bottom-start": "bottom-20 start-2",
  "top-start": "top-16 start-2",
};

/** The call in a corner, while the user goes on chatting. A button moves it, so that it never covers what is needed. */
export function CallWindow({
  call,
  media,
  onEnlarge,
}: {
  call: CallState;
  media: MediaView;
  onEnlarge: () => void;
}) {
  const { t } = useTranslation();
  const [corner, setCorner] = useState<Corner>("top-end");
  const element = useBorrowedFocus<HTMLElement>({ isPolite: true });
  const tile = mainTile(tilesOf(call, media));
  return (
    <section
      ref={element}
      tabIndex={-1}
      aria-label={t("calls.window", { name: call.target.title })}
      aria-keyshortcuts="F6"
      className={cn(
        "fixed z-40 grid w-72 max-w-[calc(100vw-1rem)] gap-2 rounded-xl border bg-popover p-2 text-popover-foreground shadow-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        PLACES[corner],
      )}
    >
      {/* Only a short way for a mouse: everybody else has the button. Two quick clicks on a button below don't count. */}
      <div className="grid gap-2" onDoubleClick={onEnlarge}>
        {tile?.picture && <PersonTile tile={tile} className="aspect-video" />}
        <div className="flex min-w-0 items-center gap-2 px-1">
          <div className="grid min-w-0 flex-1">
            <span className="truncate text-sm font-medium">
              <bdi>{call.target.title}</bdi>
            </span>
            <span className="truncate text-xs text-muted-foreground">
              <CallStatus call={call} />
            </span>
          </div>
          {call.recorded && <RecordedBadge />}
        </div>
      </div>
      <CallNotices media={media} />
      <WindowButtons
        media={media}
        onMove={() => {
          setCorner(nextCorner);
        }}
        onEnlarge={onEnlarge}
      />
    </section>
  );
}

function WindowButtons({
  media,
  onMove,
  onEnlarge,
}: {
  media: MediaView;
  onMove: () => void;
  onEnlarge: () => void;
}) {
  const { t } = useTranslation();
  const settings = useCallSettings().data;
  return (
    <div className="flex justify-between gap-1">
      <MediaSwitch
        label={t("calls.microphone")}
        isOn={media.microphone}
        icons={[MicIcon, MicOffIcon]}
        isBusy={media.opening === "MICROPHONE"}
        onPress={() => void toggleMicrophone()}
      />
      {settings?.videoEnabled && (
        <MediaSwitch
          label={t("calls.camera")}
          isOn={media.camera !== undefined}
          icons={[VideoIcon, VideoOffIcon]}
          isBusy={media.opening === "CAMERA"}
          onPress={() => void toggleCamera()}
        />
      )}
      <Button
        variant="ghost"
        className="size-12"
        aria-label={t("calls.move")}
        onClick={onMove}
      >
        <MoveIcon aria-hidden />
      </Button>
      <Button
        variant="ghost"
        className="size-12"
        aria-label={t("calls.enlarge")}
        onClick={onEnlarge}
      >
        <Maximize2Icon aria-hidden />
      </Button>
      <LeaveButton />
    </div>
  );
}
