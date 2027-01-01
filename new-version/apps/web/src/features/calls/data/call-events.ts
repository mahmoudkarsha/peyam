import type { LiveState } from "@/shared/live/connection";
import type { ServerEvent } from "@/shared/live/messages";
import type { CallPerson } from "../domain/call";
import { isRunning, type ServerReason } from "../domain/call-state";
import type { Candidate } from "../domain/candidates";
import { ring, stopAtOnce } from "./call-actions";
import { stopScreen } from "./own-media";
import { currentRun, endCallHere } from "./run";
import { callStore, happened, mediaStore } from "./stores";

/** What the server says about calls, for the one of this tab. */
export function takeCallEvent(
  event: ServerEvent,
  me: CallPerson,
  unknownName: string,
): void {
  switch (event.type) {
    case "CALL_RINGING":
      ring(me, event.body.call, unknownName);
      break;
    case "CALL_ANSWERED":
      answered(event.body.callId, event.body.answer);
      break;
    case "ICE_CANDIDATE_ADDED":
      candidate(event.body.callId, event.body.candidate);
      break;
    case "CALL_PARTICIPANTS_CHANGED":
      happened({ type: "PEOPLE", ...event.body });
      break;
    case "SCREEN_SHARING_CHANGED":
      screen(event.body, me.userId);
      break;
    case "CALL_RECORDING_CHANGED":
      happened({ type: "RECORDING", ...event.body });
      break;
    case "CALL_ENDED":
      over(event.body.callId, event.body.reason);
      break;
    default:
  }
}

const isMine = (callId: string): boolean => callStore.get()?.callId === callId;

function answered(callId: string, answer: string): void {
  const run = currentRun();
  if (!isMine(callId) || !run?.direct) return;
  happened({ type: "ANSWERED", callId });
  run.direct.takeAnswer(answer).catch(() => {
    if (!run.isOver) endCallHere({ kind: "over", reason: "FAILED" });
  });
}

function candidate(callId: string, given: Candidate): void {
  const run = currentRun();
  // While it only rings, the server keeps them until somebody answers.
  if (!isMine(callId) || !run) return;
  if (run.direct) run.direct.takeCandidate(given);
  else run.candidates.push(given);
}

function screen(
  body: { callId: string; userId: string; active: boolean },
  me: string,
): void {
  happened({ type: "SCREEN", ...body });
  if (!isMine(body.callId) || !mediaStore.get().screen) return;
  // One screen at a time: that of somebody else takes the place of mine.
  if (body.active !== (body.userId === me)) void stopScreen();
}

function over(callId: string, reason: ServerReason): void {
  if (!isMine(callId)) return;
  const answeredHere =
    reason === "ANSWERED_ELSEWHERE" && isRunning(callStore.get());
  if (!answeredHere) endCallHere({ kind: "over", reason });
}

/** A direct call ends with the live connection of either side. One through the media server goes on without it. */
export function takeLiveState(state: LiveState): void {
  const call = callStore.get();
  if (!call) return;
  const isFinal =
    state.status === "refused" ||
    (state.status === "ended" && state.reason !== "SERVER_STOPPING");
  if (isFinal) stopAtOnce();
  else if (
    state.status !== "online" &&
    call.route === "DIRECT" &&
    isRunning(call)
  )
    endCallHere({ kind: "over", reason: "FAILED" });
}
