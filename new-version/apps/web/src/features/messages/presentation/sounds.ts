const players = new Map<string, HTMLAudioElement>();

/** A short sound of the chat. A browser may refuse it until the person has clicked once. */
export function playSound(name: "incoming" | "sent" | "poke"): void {
  let player = players.get(name);
  if (!player) {
    player = new Audio(`/sounds/${name}.mp3`);
    players.set(name, player);
  }
  player.currentTime = 0;
  // Not every browser answers with a promise.
  void Promise.resolve(player.play()).catch(() => undefined);
}
