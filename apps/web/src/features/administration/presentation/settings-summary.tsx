import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useTranslation } from "react-i18next";
import type { OrganizationSettings } from "../data/organization-data-queries";
import { SettingsCard } from "./settings-card";

/** The settings for somebody who may not change them. Recording stands in it too: everybody may know that. */
export function SettingsSummary({
  settings,
}: {
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const onOff = (on: boolean) =>
    t(on ? "administration.on" : "administration.off");
  const rows = [
    [t("administration.callsEnabled"), onOff(settings.callsEnabled)],
    [t("administration.videoEnabled"), onOff(settings.videoEnabled)],
    [t("administration.groupCallsEnabled"), onOff(settings.groupCallsEnabled)],
    [
      t("administration.screenSharingEnabled"),
      onOff(settings.screenSharingEnabled),
    ],
    [
      t("administration.maxCallParticipants"),
      format.number(settings.maxCallParticipants),
    ],
    [t("administration.singleDevice"), onOff(settings.singleDevice)],
    [t("administration.maxUpload"), format.bytes(settings.maxUploadSizeBytes)],
    [t("administration.recording"), onOff(settings.recordingEnabled)],
    [t("administration.secondStep"), onOff(settings.secondStepRequired)],
  ];
  return (
    <SettingsCard title={t("administration.callsTitle")}>
      <dl className="divide-y">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-4 py-2">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </SettingsCard>
  );
}
