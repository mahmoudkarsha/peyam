import { sendLive } from "@/shared/live/live";
import type { Source } from "../domain/call";
import type { CallEnd } from "../domain/call-state";
import type { Candidate } from "../domain/candidates";
import { NO_MEDIA } from "../domain/media";
import type { CallLink } from "./call-link";
import { chosenDevices } from "./devices";
import type { DirectLink } from "./direct-link";
import { createLocalMedia, type LocalMedia } from "./local-media";
import { rememberedCall } from "./remembered-call";
import { createSpeakers, type Speakers } from "./speakers";
import { callStore, changeMedia, happened, mediaStore } from "./stores";

/** What a call holds open, from the first question for the microphone to the end. */
export interface Run {
  media: LocalMedia;
  speakers: Speakers;
  link?: CallLink;
  direct?: DirectLink;
  /** What the other side sent before the connection was there. */
  candidates: Candidate[];
  isOver: boolean;
}

let current: Run | undefined;

/** What the running call holds open, if there is one. */
export function currentRun(): Run | undefined {
  return current;
}

/** Begins to hold devices and a connection. What was open before is closed. */
export function beginRun(): Run {
  endRun();
  const run: Run = {
    media: createLocalMedia((source) => {
      lost(run, source);
    }),
    speakers: createSpeakers((isSilent) => {
      changeMedia({ isSilent });
    }),
    candidates: [],
    isOver: false,
  };
  const { speaker } = chosenDevices.get();
  if (speaker !== undefined) void run.speakers.useDevice(speaker);
  current = run;
  return run;
}

/** Switches off microphone, camera and screen at once, and then the connection. */
export function endRun(): void {
  const run = current;
  current = undefined;
  mediaStore.set(NO_MEDIA);
  if (!run) return;
  run.isOver = true;
  run.media.end();
  run.speakers.end();
  run.link?.end();
}

/** The call is over: everything goes off, then the person reads why. */
export function endCallHere(end: CallEnd): void {
  endRun();
  const isLost = end.kind === "over" && end.reason === "FAILED";
  // After a lost connection, a reload may still lead back.
  if (!isLost) rememberedCall.forget();
  happened({ type: "ENDED", end });
}

/** A device was pulled out, or the browser's button stopped the screen. */
function lost(run: Run, source: Source): void {
  if (run.isOver) return;
  void run.link?.send(source, undefined).catch(() => undefined);
  if (source === "SCREEN") {
    changeMedia({ screen: undefined });
    void tellScreen(false).catch(() => undefined);
    return;
  }
  changeMedia({
    ...(source === "MICROPHONE"
      ? { microphone: false }
      : { camera: undefined }),
    problem: { source, trouble: "MISSING" },
  });
}

/**
 * Tells the other side of a direct call that the picture is a screen now, or no longer. The media server sees it by itself.
 *
 * @throws LiveRefusal when the organization doesn't allow it.
 */
export async function tellScreen(active: boolean): Promise<void> {
  const call = callStore.get();
  if (call?.route !== "DIRECT" || call.callId === undefined) return;
  await sendLive("SCREEN_SHARING_SEND", { callId: call.callId, active });
}
