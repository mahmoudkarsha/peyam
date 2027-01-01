import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { clock } from "../domain/clock";
import type { CallEnd, CallPhase, CallState } from "../domain/call-state";
import { endText } from "../domain/end-text";
import { logKey } from "../domain/history";

/** Why a call is over or can't begin, in words. */
export function useEndText() {
  const { t } = useTranslation();
  return useCallback(
    (end: CallEnd): string => {
      const text = endText(end);
      if (text.in === "errors")
        // An unknown code falls back to the general text.
        return t(`errors.${text.code as "INTERNAL_ERROR"}`, {
          defaultValue: t("errors.INTERNAL_ERROR"),
        });
      if (text.in === "problem")
        return t(`calls.problem.${text.key as "MICROPHONE_FAILED"}`);
      return t(`calls.ended.${text.key as "ENDED"}`);
    },
    [t],
  );
}

const WAITING = {
  starting: "starting",
  calling: "calling",
  connecting: "connecting",
  reconnecting: "reconnecting",
} as const satisfies Partial<Record<CallPhase, string>>;

/** What the call waits for, or nothing while it runs. */
export function useWaitingText() {
  const { t } = useTranslation();
  return useCallback(
    (phase: CallPhase): string | undefined =>
      phase in WAITING
        ? t(`calls.${WAITING[phase as keyof typeof WAITING]}`)
        : undefined,
    [t],
  );
}

/** "Incoming video call", or who started the one of a group. */
export function useRingingText() {
  const { t } = useTranslation();
  return useCallback(
    (call: CallState): string => {
      const kind = call.video ? "Video" : "Voice";
      if (!call.target.isGroup) return t(`calls.incoming${kind}`);
      const starter = call.participants.find(
        ({ userId }) => userId === call.startedByUserId,
      );
      return t(`calls.incomingGroup${kind}`, {
        name: starter?.name ?? t("calls.unknown"),
      });
    },
    [t],
  );
}

/** What a past call says: "Missed voice call", or "Video call · 3:20". */
export function usePastCallText() {
  const { t } = useTranslation();
  return useCallback(
    (call: {
      video: boolean;
      isMissed: boolean;
      isOwn: boolean;
      durationSeconds: number;
    }): string => {
      const kind = t(`calls.log.${logKey(call)}`);
      return call.isMissed ? kind : `${kind} · ${clock(call.durationSeconds)}`;
    },
    [t],
  );
}
