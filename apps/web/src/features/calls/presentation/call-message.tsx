import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Badge } from "@newstarters/talk-ui/primitives/badge";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { PhoneIcon, PhoneMissedIcon, VideoIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Message } from "../data/types";
import type { CallTarget } from "../domain/call";
import { usePastCallText } from "./use-call-texts";
import { useStarter } from "./use-starter";

/** A call among the messages of a conversation, with a button to call again. It never leads to a recording. */
export function CallMessage({
  message,
  isOwn,
  target,
}: {
  message: Message;
  isOwn: boolean;
  target: CallTarget;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const pastCallText = usePastCallText();
  const { start, hasVideo, isBusy } = useStarter(target);
  const { call } = message;
  if (!call) return null;
  const isMissed = call.outcome === "MISSED";
  return (
    <div className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border bg-background px-3 py-1.5 text-xs font-medium">
      <CallIcon isVideo={call.video} isMissed={isMissed && !isOwn} />
      <span>{pastCallText({ ...call, isMissed, isOwn })}</span>
      {call.recorded && (
        <Badge variant="outline">{t("calls.log.recorded")}</Badge>
      )}
      <time dateTime={message.createdAt} className="text-muted-foreground">
        {format.time(message.createdAt)}
      </time>
      {start && (
        <Button
          variant="ghost"
          size="sm"
          className="pointer-coarse:min-h-11"
          aria-label={t("calls.callBack", { name: target.title })}
          disabled={isBusy}
          onClick={() => {
            start(call.video && hasVideo);
          }}
        >
          {t("calls.call")}
        </Button>
      )}
    </div>
  );
}

/** What kind of call it was. The words beside it say it too. */
export function CallIcon({
  isVideo,
  isMissed,
}: {
  isVideo: boolean;
  isMissed: boolean;
}) {
  if (isMissed)
    return (
      <PhoneMissedIcon
        aria-hidden
        className="size-4 shrink-0 text-destructive"
      />
    );
  const Icon = isVideo ? VideoIcon : PhoneIcon;
  return <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />;
}
