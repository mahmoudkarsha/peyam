import { EmptyState } from "@peyam/ui/components/empty-state";
import { PageHeader } from "@peyam/ui/components/page-header";
import { VideoIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** `/recordings`: the place of the recorded calls. Only for owners (ADR 0006). */
export function RecordingsPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader
        title={t("recordings.title")}
        description={t("recordings.description")}
      />
      <EmptyState
        icon={VideoIcon}
        title={t("recordings.empty")}
        description={t("recordings.emptyText")}
      />
    </>
  );
}
