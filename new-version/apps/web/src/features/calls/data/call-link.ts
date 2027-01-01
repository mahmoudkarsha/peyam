import type { Source } from "../domain/call";
import type { CallEnd } from "../domain/call-state";
import type { OtherMedia } from "../domain/media";

/** What a connection tells the call. */
export interface LinkEvents {
  /** For the first time, and again after an interruption. */
  onConnected: () => void;
  onInterrupted: () => void;
  onEnded: (end: CallEnd) => void;
  /** What arrives from somebody, or `undefined` when they left. */
  onOther: (userId: string, media: OtherMedia | undefined) => void;
  onSound: (name: string, track: MediaStreamTrack | undefined) => void;
  onSpeaking: (userIds: string[]) => void;
  /** Somebody who may do it switched off what the user sends. */
  onSwitchedOff: (source: Source) => void;
}

/** The way that sound and pictures take, whether direct or through the media server. */
export interface CallLink {
  /** Sends this track, or nothing more of this kind. A screen may have a sound, which comes and goes with it. */
  send: (
    source: Source,
    track: MediaStreamTrack | undefined,
    sound?: MediaStreamTrack,
  ) => Promise<void>;
  /** Without closing the microphone, so that it is there again at once. */
  setMicrophone: (isOn: boolean) => Promise<void>;
  end: () => void;
}
