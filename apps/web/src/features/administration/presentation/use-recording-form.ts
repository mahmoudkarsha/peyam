import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import {
  type OrganizationSettings,
  useSaveSettings,
} from "../data/organization-data-queries";
import { recordingSchema } from "../data/settings-schemas";
import {
  type Recording,
  riskOf,
  type RecordingRisk,
} from "../domain/settings-rules";

const valuesOf = ({ recordingEnabled, recordingRetentionDays }: Recording) => ({
  recordingEnabled,
  deletes: recordingRetentionDays !== null,
  retentionDays: recordingRetentionDays ?? 90,
});

/** The form of the recording. A change that records people or deletes recordings sooner asks before it is sent. */
export function useRecordingForm(settings: OrganizationSettings) {
  const { t } = useTranslation();
  const save = useSaveSettings();
  const [waiting, setWaiting] = useState<{
    next: Recording;
    risk: RecordingRisk;
  }>();
  const form = useForm({
    resolver: formResolver(recordingSchema),
    defaultValues: valuesOf(settings),
    values: valuesOf(settings),
    resetOptions: { keepDirtyValues: true },
  });
  const send = async (next: Recording) => {
    await save.mutateAsync({ data: { ...next } });
    form.reset(valuesOf(next));
    toast.success(t("administration.settingsSaved"));
  };
  const onSubmit = submitForm(form, async (values) => {
    const next: Recording = {
      recordingEnabled: values.recordingEnabled,
      recordingRetentionDays: values.deletes
        ? (values.retentionDays ?? null)
        : null,
    };
    const risk = riskOf(settings, next);
    if (risk === undefined) await send(next);
    else setWaiting({ next, risk });
  });
  const confirm = async () => {
    if (waiting === undefined) return;
    try {
      await send(waiting.next);
    } catch (error) {
      toast.error(errorText(t, error));
      throw error;
    }
  };
  return {
    form,
    onSubmit,
    asking: waiting?.risk,
    confirm,
    cancel: () => {
      setWaiting(undefined);
    },
  };
}
