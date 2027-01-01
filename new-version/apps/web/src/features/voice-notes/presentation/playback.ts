import { externalStore } from "@/shared/live/external-store";
import { nextSpeed, SPEEDS } from "../domain/waveform";

const SPEED_KEY = "voice-speed";

const saved = Number(localStorage.getItem(SPEED_KEY));

/** Which player plays, so that starting one pauses the others. */
export const playing = externalStore<string | undefined>(undefined);
/** The speed of all players, which the browser remembers. */
export const speed = externalStore<number>(
  SPEEDS.find((each) => each === saved) ?? 1,
);

/** 1, 1.5, 2 and from the start. */
export function cycleSpeed(): void {
  const next = nextSpeed(speed.get());
  localStorage.setItem(SPEED_KEY, String(next));
  speed.set(next);
}
