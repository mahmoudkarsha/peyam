import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { TriangleAlertIcon } from "lucide-react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { OrganizationSettings } from "../data/organization-data-queries";
import { SettingsCard } from "./settings-card";
import { SwitchField } from "./switch-field";
import { useRecordingForm } from "./use-recording-form";

/** Whether every call is recorded, and how long the recordings are kept. Only for owners. */
export function RecordingForm({
  settings,
}: {
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const { form, onSubmit, asking, confirm, cancel } =
    useRecordingForm(settings);
  const { recordingEnabled, recordingChangedAt } = settings;
  return (
    <SettingsCard
      title={t("administration.recordingTitle")}
      description={
        recordingEnabled && recordingChangedAt !== undefined
          ? t("administration.recordingSince", {
              date: format.dateTime(recordingChangedAt),
            })
          : undefined
      }
    >
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <Notice icon={TriangleAlertIcon} tone="warning">
          {t("administration.recordingWarning")}
        </Notice>
        <Fields form={form} settings={settings} />
        <FormFooter
          control={form.control}
          submitLabel={t("account.save")}
          staysOpen
        />
      </form>
      <Question asking={asking} onConfirm={confirm} onCancel={cancel} />
    </SettingsCard>
  );
}

type Recording = ReturnType<typeof useRecordingForm>;

function Fields({
  form,
  settings: { recordingEnabled, recordingAvailable },
}: {
  form: Recording["form"];
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  const deletes = useWatch({ control: form.control, name: "deletes" });
  return (
    <>
      <SwitchField
        control={form.control}
        name="recordingEnabled"
        label={t("administration.recording")}
        hint={t(
          recordingAvailable
            ? "administration.recordingHint"
            : "administration.recordingUnavailable",
        )}
        disabled={!recordingAvailable && !recordingEnabled}
      />
      <SwitchField
        control={form.control}
        name="deletes"
        label={t("administration.autoDelete")}
        hint={t("administration.autoDeleteHint")}
      />
      {deletes && (
        <TextField
          form={form}
          name="retentionDays"
          type="number"
          inputMode="numeric"
          label={t("administration.retentionDays")}
          hint={t("administration.retentionDaysHint")}
        />
      )}
    </>
  );
}

function Question({
  asking,
  onConfirm,
  onCancel,
}: {
  asking: Recording["asking"];
  onConfirm: Recording["confirm"];
  onCancel: Recording["cancel"];
}) {
  const { t } = useTranslation();
  const isShorter = asking === "shorter";
  return (
    <ConfirmDialog
      open={asking !== undefined}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      title={t(
        isShorter
          ? "administration.shorterTitle"
          : "administration.recordOnTitle",
      )}
      description={t(
        isShorter
          ? "administration.shorterText"
          : "administration.recordOnText",
      )}
      destructive={isShorter}
      onConfirm={onConfirm}
    />
  );
}
