import { useTranslation } from "react-i18next";
import { ButtonLink } from "./button-link";
import { PageHeader } from "./page-header";

/** In place of a page: the address is unknown, or the thing doesn't exist. */
export function NotFoundView() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t("page.notFound")} />
      <ButtonLink to="/">{t("page.home")}</ButtonLink>
    </>
  );
}
