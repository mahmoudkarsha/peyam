import type { Source } from "../domain/call";
import { MediaProblem, problemOf } from "../domain/media-problem";

/** The user's own microphone, camera and screen during one call. */
export interface LocalMedia {
  /**
   * Opens a device, in place of the one that is open.
   *
   * @throws MediaProblem when it can't, or when it was closed in the meantime.
   */
  open: (source: Source, deviceId?: string) => Promise<MediaStreamTrack>;
  close: (source: Source) => void;
  get: (source: Source) => MediaStreamTrack | undefined;
  /** Switches everything off at once, and lets nothing start again: a device that opens later is closed immediately. */
  end: () => void;
}

const VIDEO = { width: { ideal: 1280 }, height: { ideal: 720 } };

/** Asks the browser, which asks the person. */
async function capture(
  source: Source,
  deviceId: string | undefined,
): Promise<MediaStreamTrack> {
  const devices = navigator.mediaDevices as MediaDevices | undefined;
  if (!devices) throw new MediaProblem(source, "UNSUPPORTED");
  const device =
    deviceId === undefined ? {} : { deviceId: { exact: deviceId } };
  const sound = { echoCancellation: true, noiseSuppression: true, ...device };
  const stream =
    source === "SCREEN"
      ? await devices.getDisplayMedia({ video: true })
      : await devices.getUserMedia(
          source === "CAMERA"
            ? { video: { ...VIDEO, ...device } }
            : { audio: sound },
        );
  const [track] = stream.getTracks();
  if (!track) throw new MediaProblem(source, "MISSING");
  return track;
}

/**
 * The devices of one call. Every track that the app ever opens is made and stopped here, so that no light stays on.
 *
 * @param onLost - A device was pulled out, or the browser's own button stopped the screen.
 */
export function createLocalMedia(onLost: (source: Source) => void): LocalMedia {
  const tracks = new Map<Source, MediaStreamTrack>();
  const turns = new Map<Source, number>();
  let isOver = false;

  const close = (source: Source) => {
    turns.set(source, (turns.get(source) ?? 0) + 1);
    tracks.get(source)?.stop();
    tracks.delete(source);
  };

  const keep = (source: Source, track: MediaStreamTrack) => {
    tracks.get(source)?.stop();
    tracks.set(source, track);
    track.addEventListener("ended", () => {
      if (tracks.get(source) !== track) return;
      tracks.delete(source);
      onLost(source);
    });
  };

  return {
    async open(source, deviceId) {
      if (isOver) throw new MediaProblem(source, "CANCELLED");
      const turn = (turns.get(source) ?? 0) + 1;
      turns.set(source, turn);
      try {
        const track = await capture(source, deviceId);
        if (turns.get(source) !== turn) {
          track.stop();
          throw new MediaProblem(source, "CANCELLED");
        }
        keep(source, track);
        return track;
      } catch (error) {
        throw problemOf(source, error);
      }
    },
    close,
    get: (source) => tracks.get(source),
    end() {
      isOver = true;
      close("MICROPHONE");
      close("CAMERA");
      close("SCREEN");
    },
  };
}
