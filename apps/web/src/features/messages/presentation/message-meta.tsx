import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { cn } from "cn";
import { CheckCheckIcon, CheckIcon, ClockIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Tick } from "../domain/timeline";

const TICKS = {
  waiting: { icon: ClockIcon, text: "messages.waiting" },
  sent: { icon: CheckIcon, text: "messages.sent" },
  delivered: { icon: CheckCheckIcon, text: "messages.delivered" },
  read: { icon: CheckCheckIcon, text: "messages.read" },
} as const;

/** The time of a message, whether it was changed, and how far an own one got. */
export function MessageMeta({
  createdAt,
  isEdited = false,
  tick,
}: {
  createdAt: string;
  isEdited?: boolean;
  tick?: Tick | "waiting" | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <span className="flex items-center justify-end gap-1 text-[0.6875rem] leading-none tabular-nums">
      {isEdited && <span>{t("messages.edited")}</span>}
      <time dateTime={createdAt}>{format.time(createdAt)}</time>
      {tick && <TickMark tick={tick} />}
    </span>
  );
}

function TickMark({ tick }: { tick: Tick | "waiting" }) {
  const { t } = useTranslation();
  const { icon: Icon, text } = TICKS[tick];
  return (
    <span
      data-tick={tick}
      className={cn(
        "inline-flex",
        // Read stands out by its ground, not only by a colour.
        tick === "read" && "rounded-full bg-background px-0.5 text-primary",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">{t(text)}</span>
    </span>
  );
}
