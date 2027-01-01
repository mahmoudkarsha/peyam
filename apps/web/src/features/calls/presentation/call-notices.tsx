import { Notice } from "@newstarters/talk-ui/components/notice";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  ScreenShareIcon,
  TriangleAlertIcon,
  Volume2Icon,
  VolumeOffIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { unlockSound } from "../data/own-media";
import type { MediaView } from "../domain/media";
import { useEndText } from "./use-call-texts";

/** What the user should know during the call: a device that doesn't work, or that somebody switched it off. */
export function CallNotices({ media }: { media: MediaView }) {
  const { t } = useTranslation();
  const problem = useProblem(media);
  return (
    // Always there, so that screen readers read what comes into it.
    <div role="status" className="grid shrink-0 gap-2 px-1">
      {problem !== undefined && (
        <Notice icon={TriangleAlertIcon} tone="warning">
          {problem}
        </Notice>
      )}
      {media.isSilent && (
        <Notice
          icon={VolumeOffIcon}
          tone="warning"
          action={
            <Button onClick={unlockSound}>
              <Volume2Icon aria-hidden data-icon="inline-start" />
              {t("calls.hear")}
            </Button>
          }
        >
          {t("calls.silent")}
        </Notice>
      )}
      {media.screen && (
        <Notice icon={ScreenShareIcon}>
          {t(media.screen.hasSound ? "calls.youShareSound" : "calls.youShare")}
        </Notice>
      )}
    </div>
  );
}

function useProblem({
  refusal,
  problem,
  switchedOff,
}: MediaView): string | undefined {
  const { t } = useTranslation();
  const endText = useEndText();
  if (refusal !== undefined) return endText({ kind: "refused", code: refusal });
  if (switchedOff) return t(`calls.switchedOff.${switchedOff}`);
  if (!problem || problem.trouble === "CANCELLED") return undefined;
  return t(`calls.problem.${problem.source}_${problem.trouble}`);
}
