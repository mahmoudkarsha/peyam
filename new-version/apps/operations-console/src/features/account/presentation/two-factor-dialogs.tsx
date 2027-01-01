import { useTranslation } from "react-i18next";
import { ProofDialog } from "./proof-dialog";
import { RecoveryCodesDialog } from "./recovery-codes-dialog";
import { SetupDialog } from "./setup-dialog";
import { useTwoFactor } from "./use-two-factor";

/** What the user started, before the password was asked for. */
export type TwoFactorTask = "enable" | "renew" | "disable";

/** What follows: the password, then the authenticator or the codes. */
export function TwoFactorDialogs({
  task,
  onClose,
  onFinished,
}: {
  task: TwoFactorTask | undefined;
  onClose: () => void;
  /** The recovery codes were noted down. */
  onFinished?: () => void;
}) {
  const { t } = useTranslation();
  const steps = useTwoFactor();
  const texts = task && {
    title: t(`twoFactor.${task === "renew" ? "newCodes" : task}`),
    description: t(`twoFactor.${task}Text`),
  };
  return (
    <>
      {task && texts && (
        <ProofDialog
          {...texts}
          submitLabel={
            task === "enable" ? t("twoFactor.continue") : texts.title
          }
          needsCode={task !== "enable"}
          onClose={onClose}
          onSubmit={async (proof) => {
            await steps[task](proof);
            onClose();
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
        <RecoveryCodesDialog
          codes={steps.codes}
          onDone={() => {
            steps.finish();
            onFinished?.();
          }}
        />
      )}
    </>
  );
}
