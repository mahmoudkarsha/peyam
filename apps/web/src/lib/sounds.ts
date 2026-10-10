type SoundName = 'incoming' | 'sent' | 'poke' | 'ring' | 'ringback';

const cache = new Map<SoundName, HTMLAudioElement>();

function get(name: SoundName): HTMLAudioElement {
  let a = cache.get(name);
  if (!a) {
    a = new Audio(`/sounds/${name}.mp3`);
    a.preload = 'auto';
    cache.set(name, a);
  }
  return a;
}

/** Short UI sounds. Browsers may block playback until the first user gesture. */
export const sounds = {
  play(name: SoundName, opts: { loop?: boolean } = {}) {
    const a = get(name);
    a.loop = Boolean(opts.loop);
    a.currentTime = 0;
    void a.play().catch(() => undefined);
  },
  stop(name: SoundName) {
    const a = cache.get(name);
    if (!a) return;
    a.pause();
    a.currentTime = 0;
  },
};
