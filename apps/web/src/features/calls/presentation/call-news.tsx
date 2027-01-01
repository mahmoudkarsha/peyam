import { useTranslation } from "react-i18next";
import { useLostCall, useMe } from "../data/use-call";
import { targetOf } from "../domain/call";
import type { CallState } from "../domain/call-state";
import { useEndText, useRingingText, useWaitingText } from "./use-call-texts";

/**
 * Tells screen readers what happens with the call, on whatever page they are. Both places are always there: a new one isn't
 * read out. A call that rings interrupts, everything else waits its turn.
 */
export function CallNews({ call }: { call: CallState | undefined }) {
  const { t } = useTranslation();
  const ringingText = useRingingText();
  const news = useNews(call);
  const sharing = useSharing(call);
  return (
    <>
      <p role="alert" className="sr-only">
        {call?.phase === "incoming" &&
          t("calls.incomingNews", {
            title: call.target.title,
            kind: ringingText(call),
          })}
        {call?.phase === "incoming" &&
          call.recorded &&
          ` ${t("calls.recordedTitle")}.`}
      </p>
      <p role="status" className="sr-only">
        {news}
      </p>
      <p role="status" className="sr-only">
        {sharing}
      </p>
    </>
  );
}

function useNews(call: CallState | undefined): string | undefined {
  const { t } = useTranslation();
  const endText = useEndText();
  const waitingText = useWaitingText();
  const me = useMe();
  const lost = useLostCall();
  if (!call)
    return lost && me
      ? t("calls.wasIn", {
          name: targetOf(lost, me.userId, t("calls.unknown")).title,
        })
      : undefined;
  if (call.end) return endText(call.end);
  if (call.phase !== "active") return waitingText(call.phase);
  return call.recorded
    ? `${t("calls.connected")}. ${t("calls.recordedTitle")}.`
    : t("calls.connected");
}

function useSharing(call: CallState | undefined): string | undefined {
  const { t } = useTranslation();
  const who = call?.screenSharedByUserId;
  if (!call || who === undefined || call.phase === "ended") return undefined;
  // The user's own screen is told by the notice in the call.
  if (who === call.me.userId) return undefined;
  const person = call.participants.find(({ userId }) => userId === who);
  return t("calls.someoneShares", {
    name: person?.name ?? t("calls.unknown"),
  });
}
