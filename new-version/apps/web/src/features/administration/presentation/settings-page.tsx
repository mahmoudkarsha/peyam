import { ButtonLink } from "@peyam/ui/components/button-link";
import { LoadError } from "@peyam/ui/components/load-error";
import { LoadingView } from "@peyam/ui/components/loading-view";
import { PageHeader } from "@peyam/ui/components/page-header";
import { useTranslation } from "react-i18next";
import { can, useUser } from "@/features/authentication";
import { exportAddress, useSettings } from "../data/organization-data-queries";
import { CallSettingsForm } from "./call-settings-form";
import { RecordingForm } from "./recording-form";
import { SettingsCard } from "./settings-card";
import { SettingsSummary } from "./settings-summary";

/** `/administration/settings`: owners decide for everybody; admins only read. */
export function SettingsPage() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  const settings = useSettings();
  const isOwner = can(user, "organizationSettings:update");
  return (
    <>
      <PageHeader
        title={t("administration.settingsTitle")}
        description={t(
          isOwner
            ? "administration.settingsText"
            : "administration.settingsReadOnly",
        )}
      />
      {settings.isPending && <LoadingView />}
      {settings.isError && (
        <LoadError
          error={settings.error}
          onRetry={() => void settings.refetch()}
        />
      )}
      {settings.data && (
        <div className="grid max-w-2xl gap-4">
          {isOwner ? (
            <>
              <CallSettingsForm settings={settings.data} />
              <RecordingForm settings={settings.data} />
            </>
          ) : (
            <SettingsSummary settings={settings.data} />
          )}
          {can(user, "organizationExport:read") && <ExportCard />}
        </div>
      )}
    </>
  );
}

function ExportCard() {
  const { t } = useTranslation();
  return (
    <SettingsCard
      title={t("administration.exportTitle")}
      description={t("administration.exportText")}
    >
      <ButtonLink reloadDocument variant="outline" to={exportAddress()}>
        {t("administration.export")}
      </ButtonLink>
    </SettingsCard>
  );
}
