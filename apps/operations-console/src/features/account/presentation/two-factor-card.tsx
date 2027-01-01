import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "./settings-card";
import { TwoFactorDialogs, type TwoFactorTask } from "./two-factor-dialogs";

/** The second step of the login: whether it is on, and what can be done about it. */
export function TwoFactorCard({ isOn }: { isOn: boolean }) {
  const { t } = useTranslation();
  const [isAsking, setAsking] = useState<TwoFactorTask>();
  return (
    <SettingsCard
      title={t("twoFactor.cardTitle")}
      description={t("twoFactor.cardText")}
      action={
        <StatusBadge
          tone={isOn ? "success" : "warning"}
          label={t(isOn ? "twoFactor.on" : "twoFactor.off")}
        />
      }
    >
      <Actions isOn={isOn} onAsk={setAsking} />
      <TwoFactorDialogs
        task={isAsking}
        onClose={() => {
          setAsking(undefined);
        }}
      />
    </SettingsCard>
  );
}

function Actions({
  isOn,
  onAsk,
}: {
  isOn: boolean;
  onAsk: (task: TwoFactorTask) => void;
}) {
  const { t } = useTranslation();
  if (!isOn) {
    return (
      <Button
        onClick={() => {
          onAsk("enable");
        }}
      >
        {t("twoFactor.enable")}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onClick={() => {
          onAsk("renew");
        }}
      >
        {t("twoFactor.newCodes")}
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          onAsk("disable");
        }}
      >
        {t("twoFactor.disable")}
      </Button>
    </div>
  );
}
