import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { useTranslation } from "react-i18next";
import { AskingSwitch } from "@/shared/ui/asking-switch";
import { Loaded } from "@/shared/ui/loaded";
import { SectionCard } from "@/shared/ui/section-card";
import {
  type PlatformSettings,
  useLimits,
  useSaveSettings,
  useSettings,
} from "../data/settings-queries";
import { LimitForm } from "./limit-form";

/** `/settings`: who gets in, and the limits. */
export function SettingsPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const limits = useLimits();
  return (
    <>
      <PageHeader title={t("menu.settings")} />
      <div className="grid gap-4">
        <SectionCard title={t("settings.access")}>
          <Loaded query={settings}>
            {(data) => <Switches settings={data} />}
          </Loaded>
        </SectionCard>
        <SectionCard title={t("settings.limits")}>
          <Loaded query={limits}>
            {(data) => <LimitForm limit={data.addressRequestsPerMinute} />}
          </Loaded>
        </SectionCard>
      </div>
    </>
  );
}

function Switches({ settings }: { settings: PlatformSettings }) {
  const { t } = useTranslation();
  const save = useSaveSettings();
  return (
    <div className="grid gap-4">
      <AskingSwitch
        label={t("settings.loginEnabled")}
        hint={t("settings.loginHint")}
        offTitle={t("settings.loginOffTitle")}
        offText={t("settings.loginOffText")}
        isOn={settings.loginEnabled}
        onChange={(loginEnabled) =>
          save.mutateAsync({ data: { loginEnabled } })
        }
      />
      <AskingSwitch
        label={t("settings.registrationEnabled")}
        hint={t("settings.registrationHint")}
        offTitle={t("settings.registrationOffTitle")}
        offText={t("settings.registrationOffText")}
        isOn={settings.registrationEnabled}
        onChange={(registrationEnabled) =>
          save.mutateAsync({ data: { registrationEnabled } })
        }
      />
    </div>
  );
}
