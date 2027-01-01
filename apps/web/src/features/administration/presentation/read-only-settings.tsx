import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useTranslation } from "react-i18next";
import { ReadOnlyHint } from "@/features/plan";
import {
  type OrganizationSettings,
  useSaveSettings,
} from "../data/organization-data-queries";
import { SettingsSummary } from "./settings-summary";
import { errorText } from "@/shared/errors/error-text";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";

/** What an owner sees while the organization is read-only: the settings, and the one change that still works. */
export function ReadOnlySettings({
  settings,
}: {
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const save = useSaveSettings();
  return (
    <>
      <ReadOnlyHint />
      <SettingsSummary settings={settings} />
      {settings.recordingEnabled && (
        <ConfirmDialog
          trigger={
            <Button variant="outline" className="justify-self-start">
              {t("administration.recordOff")}
            </Button>
          }
          title={t("administration.recordOffTitle")}
          description={t("administration.recordOffText")}
          confirmLabel={t("administration.recordOff")}
          destructive={false}
          onConfirm={() =>
            attempt(
              save.mutateAsync({ data: { recordingEnabled: false } }),
              t("administration.settingsSaved"),
            )
          }
        />
      )}
    </>
  );
}
