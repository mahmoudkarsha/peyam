import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Badge } from "@newstarters/talk-ui/primitives/badge";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { PhoneIcon, VideoIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PastCall } from "../domain/history";
import { CallTargetAvatar } from "./call-avatar";
import { CallIcon } from "./call-message";
import { usePastCallText } from "./use-call-texts";
import { useStarter } from "./use-starter";

/** One call that is over, with the button to call again the same way. */
export function PastCallRow({ call }: { call: PastCall }) {
  const { t } = useTranslation();
  const format = useFormat();
  const pastCallText = usePastCallText();
  const { start, hasVideo, isBusy } = useStarter(call.target);
  const withVideo = call.video && hasVideo;
  const Icon = withVideo ? VideoIcon : PhoneIcon;
  return (
    <li className="flex min-w-0 items-center gap-3 py-2">
      <CallTargetAvatar target={call.target} />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate font-medium">
          <bdi>{call.target.title}</bdi>
        </span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <CallIcon
            isVideo={call.video}
            isMissed={call.isMissed && !call.isOwn}
          />
          <span>{pastCallText(call)}</span>
          <time dateTime={call.endedAt}>{format.dateTime(call.endedAt)}</time>
          {call.recorded && (
            <Badge variant="outline">{t("calls.log.recorded")}</Badge>
          )}
        </span>
      </div>
      {start && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("calls.callBack", { name: call.target.title })}
          disabled={isBusy}
          onClick={() => {
            start(withVideo);
          }}
        >
          <Icon aria-hidden />
        </Button>
      )}
    </li>
  );
}
