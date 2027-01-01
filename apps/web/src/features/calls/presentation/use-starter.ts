import { can, useUser } from "@/features/authentication";
import { useIsReadOnly } from "@/features/plan";
import { joinCall, startCall } from "../data/call-actions";
import { useCallSettings, useOngoingCalls } from "../data/call-queries";
import { useCall, useMe } from "../data/use-call";
import type { CallTarget } from "../domain/call";
import { isBusy } from "../domain/call-state";
import { joinable } from "../domain/ongoing";

/** What the user can do about calls in a conversation. */
export interface Starter {
  /** Enters the call that goes on there. Missing without one. */
  join?: () => void;
  /** Missing where calls aren't allowed, and while the organization is read-only. */
  start?: (video: boolean) => void;
  hasVideo: boolean;
  /** The user is in a call already. */
  isBusy: boolean;
}

/** The ways into a call of a conversation, as far as the organization allows them. */
export function useStarter(target: CallTarget): Starter {
  const me = useMe();
  const { data: user } = useUser();
  const settings = useCallSettings().data;
  const calls = useOngoingCalls().data ?? [];
  const busy = isBusy(useCall());
  const isReadOnly = useIsReadOnly();
  const common = {
    hasVideo: settings?.videoEnabled ?? false,
    isBusy: busy,
  };
  if (!me || !settings) return common;
  const [going] = joinable(calls, target.conversationId);
  // The one that the user is in themselves has its own window.
  if (going && !busy)
    return {
      ...common,
      join: () => {
        // "Join" says nothing about a camera: the user switches it on themselves.
        joinCall(me, target, going, false);
      },
    };
  const isAllowed =
    !isReadOnly &&
    can(user, "call:create") &&
    settings.callsEnabled &&
    (!target.isGroup ||
      (settings.groupCallsEnabled && settings.groupCallsAvailable));
  if (!isAllowed) return common;
  return {
    ...common,
    start: (video) => {
      startCall(me, target, { video, isRecorded: settings.recordingEnabled });
    },
  };
}
