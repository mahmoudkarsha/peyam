import { EmptyState } from "@peyam/ui/components/empty-state";
import { PageHeader } from "@peyam/ui/components/page-header";
import { PhoneIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** `/calls`: the place of the calls of the organization's conversations. */
export function CallsPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader
        title={t("calls.title")}
        description={t("calls.description")}
      />
      <EmptyState
        icon={PhoneIcon}
        title={t("calls.empty")}
        description={t("calls.emptyText")}
      />
    </>
  );
}
