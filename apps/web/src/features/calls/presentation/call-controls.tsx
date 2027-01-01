import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@newstarters/talk-ui/primitives/tooltip";
import {
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  ScreenShareIcon,
  VideoIcon,
  VideoOffIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { hangUp } from "../data/call-actions";
import { useCallSettings } from "../data/call-queries";
import {
  toggleCamera,
  toggleMicrophone,
  toggleScreen,
} from "../data/own-media";
import type { MediaView } from "../domain/media";
import { DeviceMenu } from "./device-menu";

/** A switch with a picture. Its name stays, and whether it is on is said apart from it. */
export function MediaSwitch({
  label,
  isOn,
  icons: [On, Off],
  isBusy,
  onPress,
}: {
  label: string;
  isOn: boolean;
  icons: readonly [LucideIcon, LucideIcon];
  isBusy: boolean;
  onPress: () => void;
}) {
  const Icon = isOn ? On : Off;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={isOn ? "secondary" : "outline"}
            className="size-12"
            aria-label={label}
            aria-pressed={isOn}
            aria-busy={isBusy}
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

/** Phones and tablets have no way to share the screen from a page. */
const canShareScreen = (): boolean =>
  "mediaDevices" in navigator && "getDisplayMedia" in navigator.mediaDevices;

/** What the user does with their microphone, camera and screen, and the way out. */
export function CallControls({ media }: { media: MediaView }) {
  const { t } = useTranslation();
  const settings = useCallSettings().data;
  return (
    <div
      role="group"
      aria-label={t("calls.title")}
      className="flex shrink-0 flex-wrap items-center justify-center gap-2 p-3"
    >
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
      {settings?.screenSharingEnabled && canShareScreen() && (
        <MediaSwitch
          label={t("calls.shareScreen")}
          isOn={media.screen !== undefined}
          icons={[ScreenShareIcon, ScreenShareIcon]}
          isBusy={media.opening === "SCREEN"}
          onPress={() => void toggleScreen()}
        />
      )}
      <DeviceMenu />
      <LeaveButton />
    </div>
  );
}

/** Leaves the call at once, without a question. */
export function LeaveButton() {
  const { t } = useTranslation();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="destructive"
            className="size-12"
            aria-label={t("calls.leave")}
            onClick={hangUp}
          />
        }
      >
        <PhoneOffIcon aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{t("calls.leave")}</TooltipContent>
    </Tooltip>
  );
}
