import { EmptyState } from "@peyam/ui/components/empty-state";
import { PageHeader } from "@peyam/ui/components/page-header";
import { Settings2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** `/administration`: the place of the members, the invitations and the settings. For owners and admins. */
export function AdministrationPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader
        title={t("administration.title")}
        description={t("administration.description")}
      />
      <EmptyState
        icon={Settings2Icon}
        title={t("administration.empty")}
        description={t("administration.emptyText")}
      />
    </>
  );
}
