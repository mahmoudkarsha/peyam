import { StatusBadge } from "@peyam/ui/components/status-badge";
import { Button } from "@peyam/ui/primitives/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ProofDialog } from "./proof-dialog";
import { RecoveryCodesDialog } from "./recovery-codes-dialog";
import { SettingsCard } from "./settings-card";
import { SetupDialog } from "./setup-dialog";
import { useTwoFactor } from "./use-two-factor";

/** What a button of the card starts, after the password was asked for. */
type TwoFactorTask = "enable" | "renew" | "disable";

/** The second step of the login: whether it is on, and what can be done about it. */
export function TwoFactorCard({ isOn }: { isOn: boolean }) {
  const { t } = useTranslation();
  const [isAsking, setAsking] = useState<TwoFactorTask>();
  const steps = useTwoFactor();
  const close = () => {
    setAsking(undefined);
  };
  const texts = isAsking && {
    title: t(`twoFactor.${isAsking === "renew" ? "newCodes" : isAsking}`),
    description: t(`twoFactor.${isAsking}Text`),
  };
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
      {isAsking && texts && (
        <ProofDialog
          {...texts}
          submitLabel={
            isAsking === "enable" ? t("twoFactor.continue") : texts.title
          }
          needsCode={isAsking !== "enable"}
          onClose={close}
          onSubmit={async (proof) => {
            await steps[isAsking](proof);
            close();
          }}
        />
      )}
      {steps.setupUri !== undefined && (
        <SetupDialog
          uri={steps.setupUri}
          onConfirmed={steps.confirm}
          onCancel={steps.cancel}
        />
      )}
      {steps.codes && (
        <RecoveryCodesDialog codes={steps.codes} onDone={steps.finish} />
      )}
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
