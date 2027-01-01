import { useTranslation } from "react-i18next";

/** In the place of something that can't be done while the organization is read-only: why it isn't there. */
export function ReadOnlyHint({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <p className={className ?? "text-sm text-muted-foreground"}>
      {t("plan.readOnlyHint")}
    </p>
  );
}
