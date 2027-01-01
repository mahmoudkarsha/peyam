import { useTranslation } from "react-i18next";
import type { CallState } from "../domain/call-state";
import { CallClock } from "./call-clock";
import { useWaitingText } from "./use-call-texts";

/** What the call waits for, or its clock. */
export function CallStatus({ call }: { call: CallState }) {
  const { t } = useTranslation();
  const waiting = useWaitingText()(call.phase);
  if (waiting !== undefined) return <span>{waiting}</span>;
  if (call.connectedAt === undefined) return null;
  const isAlone = call.participants.length < 2;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <CallClock since={call.connectedAt} />
      {isAlone && <span className="truncate">{t("calls.waiting")}</span>}
    </span>
  );
}
