import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { PhoneIcon, VideoIcon, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCallSettings } from "../data/call-queries";
import type { CallTarget } from "../domain/call";
import { useStarter } from "./use-starter";

/**
 * The calls of a conversation, for its head: by voice and with video, or the way into the call that goes on. A phone has one
 * button for both. Nothing for a channel, and where the organization doesn't allow calls.
 */
export function CallButtons({
  target,
  isChannel = false,
}: {
  target: CallTarget;
  isChannel?: boolean;
}) {
  const { t } = useTranslation();
  const starter = useStarter(target);
  const isRecorded = useCallSettings().data?.recordingEnabled === true;
  const recorded = isRecorded ? t("calls.recordedTitle") : undefined;
  if (isChannel) return null;
  const { join, start, isBusy, hasVideo } = starter;
  if (join)
    return <JoinButton title={target.title} isBusy={isBusy} onPress={join} />;
  if (!start) return null;
  const kinds = [
    { label: t("calls.voice"), icon: PhoneIcon, video: false },
    ...(hasVideo
      ? [{ label: t("calls.video"), icon: VideoIcon, video: true }]
      : []),
  ];
  const shared = { kinds, isBusy, start, recorded };
  if (!hasVideo) return <KindButtons {...shared} />;
  return (
    <>
      <span className="flex gap-1 max-sm:hidden">
        <KindButtons {...shared} />
      </span>
      <span className="sm:hidden">
        <KindMenu {...shared} />
      </span>
    </>
  );
}

function JoinButton({
  title,
  isBusy,
  onPress,
}: {
  title: string;
  isBusy: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      className="h-11 md:h-8"
      disabled={isBusy}
      aria-label={t("calls.joinNamed", { name: title })}
      onClick={onPress}
    >
      <PhoneIcon aria-hidden data-icon="inline-start" />
      {t("calls.join")}
    </Button>
  );
}

interface KindsProps {
  kinds: readonly { label: string; icon: LucideIcon; video: boolean }[];
  isBusy: boolean;
  start: (video: boolean) => void;
  /** Says that calls are recorded. Missing when they aren't. */
  recorded: string | undefined;
}

/** What the tooltip of a button says: its name, and that the call is recorded. */
const hintOf = (label: string, recorded: string | undefined) =>
  recorded === undefined ? label : `${label} · ${recorded}`;

function KindButtons({ kinds, isBusy, start, recorded }: KindsProps) {
  return kinds.map(({ label, icon: Icon, video }) => (
    <Button
      key={label}
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-description={recorded}
      tooltip={hintOf(label, recorded)}
      disabled={isBusy}
      onClick={() => {
        start(video);
      }}
    >
      <Icon aria-hidden />
    </Button>
  ));
}

function KindMenu({ kinds, isBusy, start, recorded }: KindsProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("calls.call")}
            aria-description={recorded}
            tooltip={hintOf(t("calls.call"), recorded)}
            disabled={isBusy}
          />
        }
      >
        <PhoneIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {kinds.map(({ label, icon: Icon, video }) => (
          <DropdownMenuItem
            key={label}
            onClick={() => {
              start(video);
            }}
          >
            <Icon aria-hidden />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
