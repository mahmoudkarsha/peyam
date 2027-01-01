import { nameOf } from "../domain/media-problem";

/** Where the voices of the others come out. */
export interface Speakers {
  /** Plays this under the name, or nothing any more. */
  play: (name: string, track: MediaStreamTrack | undefined) => void;
  useDevice: (deviceId: string) => Promise<void>;
  /** Plays what the browser refused. Only works in a click. */
  unlock: () => void;
  end: () => void;
}

/**
 * Plays the sound of a call, without an element on the page: the window of the call may change while it goes on.
 *
 * @param onBlocked - Whether the browser refuses to play before somebody presses something.
 */
export function createSpeakers(
  onBlocked: (isBlocked: boolean) => void,
): Speakers {
  const elements = new Map<string, HTMLAudioElement>();
  let device: string | undefined;

  const start = async (element: HTMLAudioElement) => {
    try {
      await element.play();
      return true;
    } catch (error) {
      if (nameOf(error) === "NotAllowedError") onBlocked(true);
      return false;
    }
  };
  const point = async (element: HTMLAudioElement) => {
    // Not in every browser, and not when the device was pulled out: then the usual one plays.
    if (device !== undefined && "setSinkId" in element)
      await element.setSinkId(device).catch(() => undefined);
  };
  const stop = (name: string) => {
    const element = elements.get(name);
    if (!element) return;
    element.pause();
    element.srcObject = null;
    elements.delete(name);
  };

  return {
    play(name, track) {
      stop(name);
      if (!track) return;
      const element = new Audio();
      element.srcObject = new MediaStream([track]);
      elements.set(name, element);
      void point(element);
      void start(element);
    },
    async useDevice(deviceId) {
      device = deviceId;
      await Promise.all([...elements.values()].map(point));
    },
    unlock() {
      onBlocked(false);
      for (const element of elements.values()) void start(element);
    },
    end() {
      for (const name of elements.keys()) stop(name);
    },
  };
}
