import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@newstarters/talk-ui/primitives/tooltip";
import { MaximizeIcon, Minimize2Icon, type LucideIcon } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { CallState } from "../domain/call-state";
import type { MediaView } from "../domain/media";
import { CallControls } from "./call-controls";
import { CallNotices } from "./call-notices";
import { CallStage } from "./call-stage";
import { CallStatus } from "./call-status";
import { PeopleSheet } from "./people-sheet";
import { RecordedBadge } from "./recorded-badge";
import { useBorrowedFocus } from "./use-borrowed-focus";

/** The call over the whole page. The page behind it is switched off meanwhile, by `CallArea`. */
export function CallScreen({
  call,
  media,
  onMinimize,
}: {
  call: CallState;
  media: MediaView;
  onMinimize: () => void;
}) {
  const element = useBorrowedFocus<HTMLElement>({ isPolite: false });
  return (
    <section
      ref={element}
      role="dialog"
      aria-modal
      aria-labelledby="call-title"
      tabIndex={-1}
      // Pictures look best on a dark ground, also in the light theme.
      // oxlint-disable-next-line better-tailwindcss/no-unknown-classes -- the theme's own switch, which has no rule of its own
      className="dark fixed inset-0 z-40 flex flex-col bg-background text-foreground outline-none"
    >
      <CallHead call={call} media={media} onMinimize={onMinimize} />
      <CallNotices media={media} />
      <CallStage call={call} media={media} />
      <CallControls media={media} />
    </section>
  );
}

function CallHead({
  call,
  media,
  onMinimize,
}: {
  call: CallState;
  media: MediaView;
  onMinimize: () => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
      <div className="grid min-w-32 flex-1">
        <h2 id="call-title" className="truncate font-semibold tracking-tight">
          <bdi>{call.target.title}</bdi>
        </h2>
        <span className="truncate text-xs text-muted-foreground">
          <CallStatus call={call} />
        </span>
      </div>
      {call.recorded && <RecordedBadge />}
      {call.route === "MEDIA_SERVER" && (
        <PeopleSheet call={call} media={media} />
      )}
      <FullScreenButton />
      <HeadButton
        label={t("calls.minimize")}
        icon={Minimize2Icon}
        onPress={onMinimize}
      />
    </header>
  );
}

function HeadButton({
  label,
  icon: Icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            className="size-11"
            aria-label={label}
            onClick={onPress}
          />
        }
      >
        <Icon aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The whole page fills the screen and not only the call, so that menus and questions stay in sight. The browser's own way
 * out is Esc; it also ends with the large view of the call.
 */
function FullScreenButton() {
  const { t } = useTranslation();
  useEffect(
    () => () => {
      if (document.fullscreenElement)
        void document.exitFullscreen().catch(() => undefined);
    },
    [],
  );
  // Safari on a phone has none.
  if (!document.fullscreenEnabled) return null;
  return (
    <HeadButton
      label={t("calls.fullScreen")}
      icon={MaximizeIcon}
      onPress={() => {
        const change = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
        change.catch(() => undefined);
      }}
    />
  );
}
