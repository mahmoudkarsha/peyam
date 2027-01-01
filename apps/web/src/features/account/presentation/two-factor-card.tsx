import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "./settings-card";
import { TwoFactorDialogs, type TwoFactorTask } from "./two-factor-dialogs";

/** The second step of the login: whether it is on, and what can be done about it. */
export function TwoFactorCard({ isOn }: { isOn: boolean }) {
  const { t } = useTranslation();
  const [task, setTask] = useState<TwoFactorTask>();
  const button = (next: TwoFactorTask, label: string) => (
    <Button
      variant={next === "enable" ? "default" : "outline"}
      onClick={() => {
        setTask(next);
      }}
    >
      {label}
    </Button>
  );
  return (
    <SettingsCard
      title={t("twoFactor.cardTitle")}
      description={t("twoFactor.cardText")}
      action={
        <StatusBadge
          tone={isOn ? "success" : "neutral"}
          label={t(isOn ? "twoFactor.on" : "twoFactor.off")}
        />
      }
    >
      <div className="flex flex-wrap gap-2">
        {isOn ? (
          <>
            {button("codes", t("twoFactor.newCodes"))}
            {button("disable", t("twoFactor.disable"))}
          </>
        ) : (
          button("enable", t("twoFactor.enable"))
        )}
      </div>
      <TwoFactorDialogs
        task={task}
        onClose={() => {
          setTask(undefined);
        }}
      />
    </SettingsCard>
  );
}
