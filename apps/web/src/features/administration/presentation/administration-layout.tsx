import { NavTabs } from "@newstarters/talk-ui/components/nav-tabs";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { useLiveRefresh } from "../data/live-refresh";

/** The tabs of the administration, above each of its pages. */
export function AdministrationLayout() {
  const { t } = useTranslation();
  useLiveRefresh();
  return (
    <>
      <NavTabs
        label={t("administration.title")}
        tabs={[
          {
            to: "/administration",
            label: t("administration.overview"),
            end: true,
          },
          {
            to: "/administration/members",
            label: t("administration.membersTitle"),
          },
          {
            to: "/administration/invitations",
            label: t("administration.invitationsTitle"),
          },
          {
            to: "/administration/settings",
            label: t("administration.settingsTitle"),
          },
          { to: "/administration/plan", label: t("plan.title") },
          {
            to: "/administration/audit-log",
            label: t("administration.auditTitle"),
          },
        ]}
      />
      <Outlet />
    </>
  );
}
