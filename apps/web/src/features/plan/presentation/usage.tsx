import { formatStorage } from "@newstarters/talk-ui/format/storage";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useTranslation } from "react-i18next";
import type { Subscription } from "../data/plan-queries";

/** People and storage used, against the limits of the plan. */
export function Usage({ plan: { usage, limits } }: { plan: Subscription }) {
  const { t } = useTranslation();
  const format = useFormat();
  const [language] = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Meter
        label={t("plan.people")}
        used={usage.members}
        limit={limits.members}
        show={format.number}
      />
      <Meter
        label={t("plan.storage")}
        used={usage.storageBytes}
        limit={limits.storageBytes}
        show={(bytes) => formatStorage(bytes, language)}
      />
    </div>
  );
}

function Meter({
  label,
  used,
  limit,
  show,
}: {
  label: string;
  used: number;
  limit: number | null;
  show: (value: number) => string;
}) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-semibold">
        {limit === null
          ? t("plan.usedNoLimit", { used: show(used) })
          : t("plan.usedOf", { used: show(used), limit: show(limit) })}
      </p>
      {limit !== null && (
        <meter
          aria-label={label}
          className="h-2 w-full"
          min={0}
          max={limit}
          high={limit * 0.8}
          value={Math.min(used, limit)}
        />
      )}
    </div>
  );
}
