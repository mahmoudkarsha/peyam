type Sound = "ring" | "ringback";

let player: HTMLAudioElement | undefined;
let playing: Sound | undefined;

/** Lets it ring: `ring` here, `ringback` while it rings there, or nothing. A browser may refuse it before the first click. */
export function letRing(sound: Sound | undefined): void {
  if (sound === playing) return;
  playing = sound;
  player?.pause();
  player = undefined;
  if (!sound) return;
  player = new Audio(`/sounds/${sound}.mp3`);
  player.loop = true;
  // Not every browser answers with a promise.
  void Promise.resolve(player.play()).catch(() => undefined);
}
