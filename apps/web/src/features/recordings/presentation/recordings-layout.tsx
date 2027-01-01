import { NavTabs } from "@newstarters/talk-ui/components/nav-tabs";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";

/** The two pages of the recordings: the list, and who opened them. */
export function RecordingsLayout() {
  const { t } = useTranslation();
  return (
    <>
      <NavTabs
        label={t("recordings.title")}
        tabs={[
          { to: "/recordings", label: t("recordings.title"), end: true },
          { to: "/recordings/accesses", label: t("recordings.accesses") },
        ]}
      />
      <Outlet />
    </>
  );
}
