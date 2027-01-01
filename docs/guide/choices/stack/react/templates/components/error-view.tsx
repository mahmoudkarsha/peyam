import { useTranslation } from "react-i18next";
import { Button } from "../primitives/button";

/** In place of a page that broke. The button loads the whole app, because this may be an old version of it (REACT-PAGE-03b). */
export function ErrorView() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="grid justify-items-start gap-4 p-4">
      <title>{t("page.broken")}</title>
      <h1 className="text-2xl font-semibold">{t("page.broken")}</h1>
      <Button
        onClick={() => {
          window.location.reload();
        }}
      >
        {t("page.tryAgain")}
      </Button>
    </div>
  );
}
