import { useTranslation } from "react-i18next";

/** While the first page is loading. */
export function LoadingView() {
  const { t } = useTranslation();
  return (
    <p role="status" className="p-4 text-muted-foreground">
      {t("page.loading")}
    </p>
  );
}
