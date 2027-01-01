import { Button } from "@newstarters/talk-ui/primitives/button";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { dismiss, joinAgain, startCall } from "../data/call-actions";
import { useCallSettings } from "../data/call-queries";
import { canRejoin, type CallState } from "../domain/call-state";
import { goesAway, isWorthAnotherTry } from "../domain/end-text";
import { CallCard } from "./call-card";
import { useEndText } from "./use-call-texts";
import { useRefusalText } from "./use-refusal-text";

const SHOWN_MS = 5_000;

/** Why the call is over or couldn't begin, and the way back into it when there is one. */
export function EndedCall({ call }: { call: CallState }) {
  const { t } = useTranslation();
  const endText = useEndText();
  const { end } = call;
  const isShort = end !== undefined && goesAway(end);
  useEffect(() => {
    if (!isShort) return;
    const timer = setTimeout(dismiss, SHOWN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isShort]);
  if (!end) return null;
  return (
    <CallCard
      label={t("calls.window", { name: call.target.title })}
      actions={
        <>
          <Button variant="outline" onClick={dismiss}>
            {t("calls.close")}
          </Button>
          <AgainButton call={call} />
        </>
      }
    >
      <span className="font-medium">
        <bdi>{call.target.title}</bdi>
      </span>
      <p className="text-muted-foreground">{endText(end)}</p>
    </CallCard>
  );
}

function AgainButton({ call }: { call: CallState }) {
  const { t } = useTranslation();
  const refusalText = useRefusalText();
  const settings = useCallSettings().data;
  const { callId, end, me, target, video } = call;
  if (canRejoin(call) && callId !== undefined)
    return (
      <Button
        onClick={() => {
          joinAgain(me, callId, t("calls.unknown")).catch((error: unknown) => {
            dismiss();
            toast.error(refusalText(error));
          });
        }}
      >
        {t("calls.joinAgain")}
      </Button>
    );
  if (call.way !== "OUT" || !end || !isWorthAnotherTry(end)) return null;
  return (
    <Button
      onClick={() => {
        const isRecorded = settings?.recordingEnabled ?? false;
        startCall(me, target, { video, isRecorded });
      }}
    >
      {t("calls.callAgain")}
    </Button>
  );
}
