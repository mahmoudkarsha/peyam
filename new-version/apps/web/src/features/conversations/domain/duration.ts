/** A duration in at most two units: 3 hours and 20 minutes, or 2 minutes and 5 seconds. */
export function durationParts(
  totalSeconds: number,
): readonly (readonly ["hours" | "minutes" | "seconds", number])[] {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0)
    return minutes > 0
      ? [
          ["hours", hours],
          ["minutes", minutes],
        ]
      : [["hours", hours]];
  if (minutes === 0) return [["seconds", seconds]];
  const rest = seconds % 60;
  return rest > 0
    ? [
        ["minutes", minutes],
        ["seconds", rest],
      ]
    : [["minutes", minutes]];
}
