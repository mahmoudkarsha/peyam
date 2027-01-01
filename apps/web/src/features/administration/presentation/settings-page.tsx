import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { useTranslation } from "react-i18next";
import { can, useUser } from "@/features/authentication";
import { useIsReadOnly } from "@/features/plan";
import {
  exportAddress,
  type OrganizationSettings,
  useSettings,
} from "../data/organization-data-queries";
import { CallSettingsForm } from "./call-settings-form";
import { DeleteOrganizationCard } from "./delete-organization-card";
import { ReadOnlySettings } from "./read-only-settings";
import { RecordingForm } from "./recording-form";
import { SecondStepCard } from "./second-step-card";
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
          <Settings settings={settings.data} isOwner={isOwner} />
          {can(user, "organizationExport:read") && <ExportCard />}
          {can(user, "organization:delete") && user?.activeOrganization && (
            <DeleteOrganizationCard organization={user.activeOrganization} />
          )}
        </div>
      )}
    </>
  );
}

/** Owners change, admins read. While the organization is read-only, owners read too. */
function Settings({
  settings,
  isOwner,
}: {
  settings: OrganizationSettings;
  isOwner: boolean;
}) {
  const isReadOnly = useIsReadOnly();
  if (!isOwner) return <SettingsSummary settings={settings} />;
  if (isReadOnly) return <ReadOnlySettings settings={settings} />;
  return (
    <>
      <CallSettingsForm settings={settings} />
      <RecordingForm settings={settings} />
      <SecondStepCard settings={settings} />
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
