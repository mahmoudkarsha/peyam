import type { Source } from "../domain/call";
import { MediaProblem, problemOf } from "../domain/media-problem";

/** What is asked of the browser. */
export interface Wish {
  deviceId?: string | undefined;
  /** Of a screen: also what is heard in it. */
  withSound?: boolean;
}

/** One device that is open. */
interface Opened {
  track: MediaStreamTrack;
  sound?: MediaStreamTrack;
}

/** The user's own microphone, camera and screen during one call. */
export interface LocalMedia {
  /**
   * Opens a device, in place of the one that is open. A screen comes with its sound when that is asked for and the person
   * and the browser give it: {@link screenSound}.
   *
   * @throws MediaProblem when it can't, or when it was closed in the meantime.
   */
  open: (source: Source, wish?: Wish) => Promise<MediaStreamTrack>;
  close: (source: Source) => void;
  get: (source: Source) => MediaStreamTrack | undefined;
  /** What is heard in the shared screen. It begins and ends with its picture. */
  screenSound: () => MediaStreamTrack | undefined;
  /** Switches everything off at once, and lets nothing start again: a device that opens later is closed immediately. */
  end: () => void;
}

const VIDEO = { width: { ideal: 1280 }, height: { ideal: 720 } };

/** Newer than the types of the browser. A browser that doesn't know one passes over it. */
type ScreenWish = DisplayMediaStreamOptions & {
  audio: false | (MediaTrackConstraints & { restrictOwnAudio: boolean });
  selfBrowserSurface: "exclude";
};

/** The tab of the call isn't offered: a picture of itself in itself. Nor do the others hear themselves in the sound of a whole screen. */
const screenWish = (withSound: boolean): ScreenWish => ({
  video: true,
  audio: withSound && { restrictOwnAudio: true },
  selfBrowserSurface: "exclude",
});

/** Asks the browser, which asks the person. */
async function capture(
  source: Source,
  { deviceId, withSound = false }: Wish,
): Promise<Opened> {
  const devices = navigator.mediaDevices as MediaDevices | undefined;
  if (!devices) throw new MediaProblem(source, "UNSUPPORTED");
  const device =
    deviceId === undefined ? {} : { deviceId: { exact: deviceId } };
  const voice = { echoCancellation: true, noiseSuppression: true, ...device };
  const stream =
    source === "SCREEN"
      ? await devices.getDisplayMedia(screenWish(withSound))
      : await devices.getUserMedia(
          source === "CAMERA"
            ? { video: { ...VIDEO, ...device } }
            : { audio: voice },
        );
  const tracks = stream.getTracks();
  const sound = tracks.find(({ kind }) => kind === "audio");
  if (source === "MICROPHONE" && sound) return { track: sound };
  const picture = tracks.find(({ kind }) => kind === "video");
  if (!picture) {
    for (const track of tracks) track.stop();
    throw new MediaProblem(source, "MISSING");
  }
  // Letters stay sharp, rather than every movement smooth.
  if (source === "SCREEN") picture.contentHint = "detail";
  return { track: picture, ...(sound && { sound }) };
}

function stop(opened: Opened | undefined): void {
  opened?.track.stop();
  opened?.sound?.stop();
}

/**
 * The devices of one call. Every track that the app ever opens is made and stopped here, so that no light stays on.
 *
 * @param onLost - A device was pulled out, or the browser's own button stopped the screen.
 */
export function createLocalMedia(onLost: (source: Source) => void): LocalMedia {
  const open = new Map<Source, Opened>();
  const turns = new Map<Source, number>();
  let isOver = false;

  const close = (source: Source) => {
    turns.set(source, (turns.get(source) ?? 0) + 1);
    stop(open.get(source));
    open.delete(source);
  };

  const keep = (source: Source, opened: Opened) => {
    stop(open.get(source));
    open.set(source, opened);
    opened.track.addEventListener("ended", () => {
      if (open.get(source) !== opened) return;
      stop(opened);
      open.delete(source);
      onLost(source);
    });
  };

  return {
    async open(source, wish = {}) {
      if (isOver) throw new MediaProblem(source, "CANCELLED");
      const turn = (turns.get(source) ?? 0) + 1;
      turns.set(source, turn);
      try {
        const opened = await capture(source, wish);
        if (turns.get(source) !== turn) {
          stop(opened);
          throw new MediaProblem(source, "CANCELLED");
        }
        keep(source, opened);
        return opened.track;
      } catch (error) {
        throw problemOf(source, error);
      }
    },
    close,
    get: (source) => open.get(source)?.track,
    screenSound: () => open.get("SCREEN")?.sound,
    end() {
      isOver = true;
      close("MICROPHONE");
      close("CAMERA");
      close("SCREEN");
    },
  };
}
