let context: AudioContext | undefined;

/** The one audio context of the tab: browsers limit how many a page may open. */
export function audioContext(): AudioContext {
  context ??= new AudioContext();
  return context;
}
