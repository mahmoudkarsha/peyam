import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useTranslation } from "react-i18next";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 0 for today, 1 for yesterday, `undefined` for longer ago. */
function daysAgo(moment: string): number | undefined {
  const day = new Date(moment).toDateString();
  const found = [0, 1].find(
    (ago) => new Date(Date.now() - ago * DAY_MS).toDateString() === day,
  );
  return found;
}

/** "Today", "Yesterday" or the day, above the first message of it. */
export function DayLine({ moment }: { moment: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  const ago = daysAgo(moment);
  const label = () => {
    if (ago === 0) return t("messages.today");
    if (ago === 1) return t("messages.yesterday");
    return format.date(moment, "full");
  };
  return (
    <p className="mx-auto mb-2 w-fit rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
      {label()}
    </p>
  );
}
