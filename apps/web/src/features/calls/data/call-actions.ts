import * as Sentry from "@sentry/react";
import {
  getCall,
  getRelayCredentials,
  joinCall as askToJoin,
  listCalls,
} from "@/shared/http";
import { sendLive } from "@/shared/live/live";
import {
  targetOf,
  type CallPerson,
  type CallTarget,
  type KnownCall,
} from "../domain/call";
import { isBusy, type CallEnd } from "../domain/call-state";
import { MediaProblem, nameOf } from "../domain/media-problem";
import { openDirectLink, type DirectLink } from "./direct-link";
import { eventsOf } from "./link-events";
import { openDevice, showProblem } from "./own-media";
import { codeOfRefusal } from "./refusals";
import { rememberedCall } from "./remembered-call";
import { openRoomLink } from "./room-link";
import { beginRun, endCallHere, endRun, type Run } from "./run";
import { callStore, changeMedia, happened, mediaStore } from "./stores";
import type { CallConnection } from "./types";

/** The call ended while something was still on its way. */
class TooLate extends Error {}

/** Calls somebody, or a group. A call that will be recorded first asks whether that is fine. */
export function startCall(
  me: CallPerson,
  target: CallTarget,
  kind: { video: boolean; isRecorded: boolean },
): void {
  if (isBusy(callStore.get())) return;
  happened({ type: "START", me, target, ...kind });
  if (!kind.isRecorded) void attempt(kind.video, place);
}

/** Enters a call that goes on. A recorded one first asks whether that is fine. */
export function joinCall(
  me: CallPerson,
  target: CallTarget,
  call: KnownCall,
  withCamera: boolean,
): void {
  if (isBusy(callStore.get())) return;
  happened({ type: "JOIN", me, target, call });
  if (!call.recorded) void attempt(withCamera, enter);
}

/**
 * Enters a call again by its ID: after a lost connection or a reload. Without the camera, which the person switches on
 * themselves.
 *
 * @throws ApiError when it is over.
 */
export async function joinAgain(
  me: CallPerson,
  callId: string,
  unknownName: string,
): Promise<void> {
  const call = await getCall(callId);
  joinCall(me, targetOf(call, me.userId, unknownName), call, false);
}

/** The person agrees that the call is recorded. */
export function agree(withCamera: boolean): void {
  const call = callStore.get();
  if (call?.phase !== "asking") return;
  happened({ type: "AGREED" });
  void attempt(withCamera, call.way === "OUT" ? place : enter);
}

/** Answers a call that rings. */
export function accept(withCamera: boolean): void {
  const call = callStore.get();
  if (call?.phase !== "incoming") return;
  happened({ type: "ACCEPTED" });
  void attempt(withCamera, call.route === "DIRECT" ? answer : enter);
}

/** Lets it ring no more, on all devices of the user. */
export function reject(): void {
  const call = callStore.get();
  if (call?.phase !== "incoming" || call.callId === undefined) return;
  happened({ type: "CLOSED" });
  // It may be over already.
  void sendLive("CALL_REJECT", { callId: call.callId }).catch(() => undefined);
}

/** Leaves the call, or stops calling. Camera and microphone are off before the server hears of it. */
export function hangUp(): void {
  const call = callStore.get();
  endRun();
  rememberedCall.forget();
  happened({ type: "CLOSED" });
  if (call?.callId !== undefined && call.phase !== "ended")
    tellLeft(call.callId);
}

/** Takes the message about an ended call away, or the question before a recorded one. */
export function dismiss(): void {
  const phase = callStore.get()?.phase;
  if (phase === "ended" || phase === "asking") happened({ type: "CLOSED" });
}

/** Without a connection, the media server and the end of the connection tell it too. */
function tellLeft(callId: string): void {
  void sendLive("CALL_HANG_UP", { callId }).catch(() => undefined);
}

/** Opens microphone and camera, then goes the way. Whatever goes wrong ends the call with a reason. */
async function attempt(
  withCamera: boolean,
  way: (run: Run) => Promise<void>,
): Promise<void> {
  const run = beginRun();
  try {
    await openDevices(run, withCamera);
    await way(run);
  } catch (error) {
    if (run.isOver) return;
    const { callId, phase } = callStore.get() ?? {};
    endCallHere(endOf(error));
    if (callId !== undefined && phase !== "ended") tellLeft(callId);
  }
}

function endOf(error: unknown): CallEnd {
  const code = codeOfRefusal(error);
  if (code !== undefined) return { kind: "refused", code };
  if (error instanceof MediaProblem && error.trouble !== "CANCELLED")
    return { kind: "media", problem: error.trouble };
  // Never the error itself: the browser's messages quote the description with the addresses in it.
  Sentry.captureException(new Error(`A call failed: ${nameOf(error)}`));
  return { kind: "over", reason: "FAILED" };
}

function stillRuns(run: Run): void {
  if (run.isOver) throw new TooLate();
}

/** Nobody calls without a microphone. Who joins may listen. The camera is never a reason not to talk. */
async function openDevices(run: Run, withCamera: boolean): Promise<void> {
  const mustSpeak = callStore.get()?.way === "OUT";
  changeMedia({ opening: "MICROPHONE" });
  try {
    await openDevice(run, "MICROPHONE");
  } catch (error) {
    if (mustSpeak || run.isOver) throw error;
    showProblem("MICROPHONE", error);
  }
  if (withCamera)
    await openDevice(run, "CAMERA").catch((error: unknown) => {
      showProblem("CAMERA", error);
    });
  stillRuns(run);
  changeMedia({ opening: undefined });
}

/** Starts the call at the server, which says how it goes. */
async function place(run: Run): Promise<void> {
  const call = callStore.get();
  if (!call) return;
  const connection = await ask(call.target.conversationId, call.video);
  if (!connection) {
    await enterTheOneThatIsThere(run);
    return;
  }
  const { callId, route, recorded } = connection;
  if (run.isOver) {
    // Hung up before the server had answered.
    tellLeft(callId);
    return;
  }
  if (recorded && !call.recorded) {
    // Recording was switched on a moment ago: nobody has agreed to it.
    endRun();
    happened({ type: "MUST_ASK" });
    tellLeft(callId);
    return;
  }
  happened({ type: "PLACED", callId, route, recorded });
  if (route === "MEDIA_SERVER") await enterRoom(run, connection);
  else await offer(run, callId);
}

/** @returns Nothing when the conversation has a call already. */
async function ask(
  conversationId: string,
  video: boolean,
): Promise<CallConnection | undefined> {
  try {
    const { connection } = await sendLive("CALL_START", {
      conversationId,
      video,
    });
    if (!connection) throw new Error("An answer without a connection");
    return connection;
  } catch (error) {
    if (codeOfRefusal(error) === "CALL_IN_PROGRESS") return undefined;
    throw error;
  }
}

/** Somebody else was quicker: their call is the one of this conversation. */
async function enterTheOneThatIsThere(run: Run): Promise<void> {
  const before = callStore.get();
  const { items } = await listCalls();
  stillRuns(run);
  const found = items.find(
    ({ conversationId }) => conversationId === before?.target.conversationId,
  );
  if (!before || !found || (found.route === "DIRECT" && !found.offer)) {
    endCallHere({ kind: "refused", code: "CALL_IN_PROGRESS" });
    return;
  }
  // It asks by itself before a recorded one, and rings when it waits for an answer.
  const { me, target, video } = before;
  endRun();
  happened({ type: "CLOSED" });
  if (found.myState === "RINGING")
    happened({ type: "RING", me, target, call: found });
  else joinCall(me, target, found, video);
}

/** Enters a call through the media server. */
async function enter(run: Run): Promise<void> {
  const callId = callStore.get()?.callId;
  if (callId === undefined) return;
  const connection = await askToJoin(callId);
  if (run.isOver) {
    tellLeft(callId);
    return;
  }
  await enterRoom(run, connection);
}

async function enterRoom(
  run: Run,
  { mediaServer }: CallConnection,
): Promise<void> {
  if (!mediaServer) throw new Error("An answer without the media server");
  const link = await openRoomLink(mediaServer, eventsOf(run));
  if (run.isOver) {
    link.end();
    return;
  }
  run.link = link;
  await link.send("MICROPHONE", run.media.get("MICROPHONE"));
  await link.send("CAMERA", run.media.get("CAMERA"));
  // Muted while it was still connecting.
  if (!mediaStore.get().microphone) await link.setMicrophone(false);
}

/** Opens the direct connection, with the relay for those who can't reach each other. */
async function openDirect(run: Run, callId: string): Promise<DirectLink> {
  const { iceServers } = await getRelayCredentials();
  stillRuns(run);
  const call = callStore.get();
  const other = call?.participants.find(
    ({ userId }) => userId !== call.me.userId,
  );
  const link = openDirectLink({
    me: call?.me.userId ?? "",
    other: other?.userId ?? "",
    iceServers,
    tracks: run.media.get,
    onCandidate: (candidate) => {
      void sendLive("ICE_CANDIDATE_SEND", { callId, candidate }).catch(
        () => undefined,
      );
    },
    events: eventsOf(run),
  });
  run.link = link;
  run.direct = link;
  for (const candidate of run.candidates.splice(0))
    link.takeCandidate(candidate);
  return link;
}

/** Makes the other side ring. */
async function offer(run: Run, callId: string): Promise<void> {
  const link = await openDirect(run, callId);
  const description = await link.offer();
  stillRuns(run);
  await sendLive("CALL_OFFER", { callId, offer: description });
  link.sendCandidates();
}

/** Takes a direct call. */
async function answer(run: Run): Promise<void> {
  const callId = callStore.get()?.callId;
  if (callId === undefined) return;
  const call = await getCall(callId);
  if (call.offer === undefined) {
    endCallHere({ kind: "refused", code: "CALL_NOT_RINGING" });
    return;
  }
  const link = await openDirect(run, callId);
  const description = await link.answer(call.offer);
  stillRuns(run);
  await sendLive("CALL_ANSWER", { callId, answer: description });
  link.sendCandidates();
}

/** Lets a call ring that the server told of, unless the user is in another one. */
export function ring(
  me: CallPerson,
  call: KnownCall,
  unknownName: string,
): void {
  happened({
    type: "RING",
    me,
    target: targetOf(call, me.userId, unknownName),
    call,
  });
}

/** Everything goes off at once: the user logs out, closes the page or changes the organization. */
export function stopAtOnce(): void {
  const call = callStore.get();
  endRun();
  happened({ type: "CLOSED" });
  if (isBusy(call) && call.callId !== undefined) tellLeft(call.callId);
}
