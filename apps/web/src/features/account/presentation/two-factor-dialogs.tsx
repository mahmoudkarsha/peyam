import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  useDisableTwoFactor,
  useNewRecoveryCodes,
  useStartTwoFactor,
} from "../data/two-factor-queries";
import { PasswordDialog } from "./password-dialog";
import { RecoveryCodesDialog } from "./recovery-codes-dialog";
import { SetupDialog } from "./setup-dialog";

/** What the user started in the card. */
export type TwoFactorTask = "enable" | "disable" | "codes";

const TEXTS = {
  enable: ["twoFactor.enable", "twoFactor.enableText", "twoFactor.continue"],
  codes: ["twoFactor.newCodes", "twoFactor.codesText", "twoFactor.newCodes"],
  disable: ["twoFactor.disable", "twoFactor.disableText", "twoFactor.disable"],
} as const;

/** Props of {@link TwoFactorDialogs}. */
export interface TwoFactorDialogsProps {
  /** Nothing when no task is open. */
  task: TwoFactorTask | undefined;
  onClose: () => void;
  /** The recovery codes were noted down. */
  onFinished?: () => void;
}

interface Setup {
  totpURI: string;
  backupCodes: string[];
}

/** What follows a button of the card: the password, then the authenticator or the codes. */
export function TwoFactorDialogs({
  task,
  onClose,
  onFinished,
}: TwoFactorDialogsProps) {
  const { t } = useTranslation();
  const [setup, setSetup] = useState<Setup>();
  const [codes, setCodes] = useState<string[]>();
  const run = useTask(task, { setSetup, setCodes, onClose });

  if (codes !== undefined) {
    return (
      <RecoveryCodesDialog
        codes={codes}
        onDone={() => {
          setCodes(undefined);
          onFinished?.();
        }}
      />
    );
  }
  if (setup !== undefined) {
    return (
      <SetupDialog
        uri={setup.totpURI}
        onCancel={() => {
          setSetup(undefined);
        }}
        onConfirmed={() => {
          toast.success(t("twoFactor.enabled"));
          setSetup(undefined);
          setCodes(setup.backupCodes);
        }}
      />
    );
  }
  if (task === undefined) return null;
  const [title, text, action] = TEXTS[task];
  return (
    <PasswordDialog
      title={t(title)}
      description={t(text)}
      submitLabel={t(action)}
      onSubmit={run}
      onClose={onClose}
    />
  );
}

interface TaskResults {
  setSetup: (setup: Setup) => void;
  setCodes: (codes: string[]) => void;
  onClose: () => void;
}

function useTask(
  task: TwoFactorTask | undefined,
  { setSetup, setCodes, onClose }: TaskResults,
) {
  const { t } = useTranslation();
  const start = useStartTwoFactor();
  const disable = useDisableTwoFactor();
  const newCodes = useNewRecoveryCodes();

  return async (password: string) => {
    if (task === "enable") {
      const answer = await start.mutateAsync(password);
      // Only an authenticator app is offered, so the answer has its key.
      if ("totpURI" in answer) setSetup(answer);
    }
    if (task === "codes")
      setCodes((await newCodes.mutateAsync(password)).backupCodes);
    if (task === "disable") {
      await disable.mutateAsync(password);
      toast.success(t("twoFactor.disabled"));
    }
    onClose();
  };
}
