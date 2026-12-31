import { useTranslation } from "react-i18next";
import { Spinner } from "../primitives/spinner";

/** While a page is loading. */
export function LoadingView() {
  const { t } = useTranslation();
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 p-6 text-muted-foreground"
    >
      <Spinner />
      {t("page.loading")}
    </p>
  );
}
