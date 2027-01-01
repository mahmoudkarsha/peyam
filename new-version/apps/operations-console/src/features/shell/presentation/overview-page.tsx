import { EmptyState } from "@peyam/ui/components/empty-state";
import { PageHeader } from "@peyam/ui/components/page-header";
import { LayoutDashboardIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** `/`: the place of the platform's numbers. */
export function OverviewPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader
        title={t("overview.title")}
        description={t("overview.description")}
      />
      <EmptyState
        icon={LayoutDashboardIcon}
        title={t("overview.empty")}
        description={t("overview.emptyText")}
      />
    </>
  );
}
