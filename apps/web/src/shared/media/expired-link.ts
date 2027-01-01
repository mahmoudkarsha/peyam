/**
 * The storage's link behind a file's address works for five minutes. Somebody who jumps or goes on after that gets an error, and the same
 * address leads to a new link.
 */
const AT_LEAST_MS = 60_000;

const startedAt = new WeakMap<HTMLMediaElement, number>();

/** Call it when the player has loaded something. */
export function noteStart(element: HTMLMediaElement): void {
  startedAt.set(element, Date.now());
}

/**
 * Call it when the player can't go on: it loads again and goes on at the same place.
 *
 * @returns False when the file itself is broken: it failed at once.
 */
export function goOnWithNewLink(element: HTMLMediaElement): boolean {
  const since = startedAt.get(element);
  if (since === undefined || Date.now() - since < AT_LEAST_MS) return false;
  startedAt.delete(element);
  const { currentTime, paused, playbackRate } = element;
  element.addEventListener(
    "loadedmetadata",
    () => {
      element.currentTime = currentTime;
      element.playbackRate = playbackRate;
      if (!paused) void element.play().catch(() => undefined);
    },
    { once: true },
  );
  element.load();
  return true;
}
