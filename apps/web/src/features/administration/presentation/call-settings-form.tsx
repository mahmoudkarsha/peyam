import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import {
  type OrganizationSettings,
  useSaveSettings,
} from "../data/organization-data-queries";
import { callSettingsSchema } from "../data/settings-schemas";
import { toBytes, toMegabytes } from "../domain/settings-rules";
import { SettingsCard } from "./settings-card";
import { SwitchField } from "./switch-field";

const valuesOf = (settings: OrganizationSettings) => ({
  singleDevice: settings.singleDevice,
  maxUploadMegabytes: toMegabytes(settings.maxUploadSizeBytes),
  callsEnabled: settings.callsEnabled,
  videoEnabled: settings.videoEnabled,
  groupCallsEnabled: settings.groupCallsEnabled,
  screenSharingEnabled: settings.screenSharingEnabled,
  maxCallParticipants: settings.maxCallParticipants,
});

function useCallSettingsForm(settings: OrganizationSettings) {
  const { t } = useTranslation();
  const save = useSaveSettings();
  const form = useForm({
    resolver: formResolver(callSettingsSchema),
    defaultValues: valuesOf(settings),
    // Somebody else may change them while the page is open: what is typed here stays.
    values: valuesOf(settings),
    resetOptions: { keepDirtyValues: true },
  });
  const onSubmit = submitForm(
    form,
    async (values) => {
      const { maxUploadMegabytes, ...data } = values;
      await save.mutateAsync({
        data: { ...data, maxUploadSizeBytes: toBytes(maxUploadMegabytes) },
      });
      form.reset(values);
      toast.success(t("administration.settingsSaved"));
    },
    { ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH: "maxUploadMegabytes" },
  );
  return { form, onSubmit };
}

const SWITCHES = [
  "callsEnabled",
  "videoEnabled",
  "groupCallsEnabled",
  "screenSharingEnabled",
  "singleDevice",
] as const;

/** Calls, video, group calls, screens, one device and the largest upload. Only for owners. */
export function CallSettingsForm({
  settings,
}: {
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  const { form, onSubmit } = useCallSettingsForm(settings);
  return (
    <SettingsCard title={t("administration.callsTitle")}>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <Switches control={form.control} settings={settings} />
        <TextField
          form={form}
          name="maxCallParticipants"
          type="number"
          inputMode="numeric"
          label={t("administration.maxCallParticipants")}
          hint={t("administration.maxCallParticipantsHint")}
        />
        <TextField
          form={form}
          name="maxUploadMegabytes"
          type="number"
          inputMode="numeric"
          label={t("administration.maxUpload")}
          hint={t("administration.maxUploadHint")}
        />
        <FormFooter
          control={form.control}
          submitLabel={t("account.save")}
          staysOpen
        />
      </form>
    </SettingsCard>
  );
}

function Switches({
  control,
  settings,
}: {
  control: ReturnType<typeof useCallSettingsForm>["form"]["control"];
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  // Without a media server there are no group calls to switch on.
  const isMissing = (name: (typeof SWITCHES)[number]) =>
    name === "groupCallsEnabled" && !settings.groupCallsAvailable;
  return SWITCHES.map((name) => (
    <SwitchField
      key={name}
      control={control}
      name={name}
      label={t(`administration.${name}`)}
      hint={t(
        isMissing(name)
          ? "administration.groupCallsUnavailable"
          : `administration.${name}Hint`,
      )}
      disabled={isMissing(name)}
    />
  ));
}
