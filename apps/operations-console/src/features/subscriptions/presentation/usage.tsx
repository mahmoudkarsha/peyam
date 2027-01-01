import { formatStorage } from "@newstarters/talk-ui/format/storage";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useTranslation } from "react-i18next";
import type { CustomerSubscription } from "../data/subscription-queries";

/** People and storage used, against the limits. */
export function Usage({
  subscription: { usage, limits },
}: {
  subscription: CustomerSubscription;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [language] = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Meter
        label={t("subscriptions.people")}
        used={usage.members}
        limit={limits.members}
        show={format.number}
      />
      <Meter
        label={t("subscriptions.storage")}
        used={usage.storageBytes}
        limit={limits.storageBytes}
        show={(bytes) => formatStorage(bytes, language)}
      />
    </div>
  );
}

/** "3 of 10", or only what is used when there is no limit. */
export function useUsedOf() {
  const { t } = useTranslation();
  return (
    used: number,
    limit: number | null,
    show: (value: number) => string,
  ) =>
    limit === null
      ? t("subscriptions.usedNoLimit", { used: show(used) })
      : t("subscriptions.usedOf", { used: show(used), limit: show(limit) });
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
  const usedOf = useUsedOf();
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-semibold">{usedOf(used, limit, show)}</p>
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
      {limit !== null && used > limit && (
        <p className="text-sm text-destructive">
          {t("subscriptions.overLimit")}
        </p>
      )}
    </div>
  );
}
