import type { Source } from "../domain/call";
import type { OtherMedia } from "../domain/media";
import type { LinkEvents } from "./call-link";
import { rememberedCall } from "./remembered-call";
import { endCallHere, type Run } from "./run";
import { callStore, changeMedia, happened, mediaStore } from "./stores";

/** What the connection of a call changes. After the end of the call, it changes nothing any more. */
export function eventsOf(run: Run): LinkEvents {
  const whileItRuns =
    <Given extends unknown[]>(react: (...given: Given) => void) =>
    (...given: Given) => {
      if (!run.isOver) react(...given);
    };
  return {
    onConnected: whileItRuns(connected),
    onInterrupted: whileItRuns(() => {
      happened({ type: "INTERRUPTED" });
    }),
    onEnded: whileItRuns(endCallHere),
    onOther: whileItRuns(showOther),
    onSound: whileItRuns((name, track) => {
      run.speakers.play(name, track);
    }),
    onSpeaking: whileItRuns((speaking) => {
      const before = mediaStore.get().speaking;
      if (speaking.join() !== before.join()) changeMedia({ speaking });
    }),
    onSwitchedOff: whileItRuns((source) => {
      switchedOff(run, source);
    }),
  };
}

function connected(): void {
  happened({ type: "CONNECTED", at: Date.now() });
  const call = callStore.get();
  if (call?.route === "MEDIA_SERVER" && call.callId !== undefined)
    rememberedCall.set(call.me.userId, call.callId);
}

function showOther(userId: string, media: OtherMedia | undefined): void {
  const { [userId]: _, ...others } = mediaStore.get().others;
  changeMedia({ others: media ? { ...others, [userId]: media } : others });
  if (media) happened({ type: "PERSON_CAME", at: Date.now() });
}

/** By somebody who may do it. What the user switched off themselves is off already. */
function switchedOff(run: Run, source: Source): void {
  const media = mediaStore.get();
  if (source === "MICROPHONE") {
    if (media.microphone)
      changeMedia({ microphone: false, switchedOff: source });
    return;
  }
  const isOn = source === "CAMERA" ? media.camera : media.screen;
  if (!isOn) return;
  run.media.close(source);
  void run.link?.send(source, undefined).catch(() => undefined);
  changeMedia({
    ...(source === "CAMERA" ? { camera: undefined } : { screen: undefined }),
    switchedOff: source,
  });
}
