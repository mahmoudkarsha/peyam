/** How long ago a day was, as the list of chats tells them apart: by the calendar of the reader. */
export function ageOf(moment: Date, now: Date): "today" | "thisWeek" | "older" {
  if (moment.toDateString() === now.toDateString()) return "today";
  const firstDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 6,
  );
  return moment >= firstDay && moment < now ? "thisWeek" : "older";
}
