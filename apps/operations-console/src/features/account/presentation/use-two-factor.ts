import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  type TwoFactorProof,
  useDisableTwoFactor,
  useNewRecoveryCodes,
  useStartTwoFactor,
} from "../data/two-factor-queries";

interface Setup {
  uri: string;
  codes: readonly string[];
}

/** What the card can do, and what is shown after it: the key of a new authenticator, then the recovery codes. */
export function useTwoFactor() {
  const { t } = useTranslation();
  const start = useStartTwoFactor();
  const disable = useDisableTwoFactor();
  const newCodes = useNewRecoveryCodes();
  const [setup, setSetup] = useState<Setup>();
  const [codes, setCodes] = useState<readonly string[]>();

  return {
    setupUri: setup?.uri,
    codes,
    enable: async ({ password }: TwoFactorProof) => {
      const answer = await start.mutateAsync(password);
      // Only an authenticator app is offered, so the answer has its key.
      if ("totpURI" in answer)
        setSetup({ uri: answer.totpURI, codes: answer.backupCodes });
    },
    disable: async (proof: TwoFactorProof) => {
      await disable.mutateAsync(proof);
      toast.success(t("twoFactor.disabled"));
    },
    /** The authenticator works: now its recovery codes. */
    confirm: () => {
      toast.success(t("twoFactor.enabled"));
      setCodes(setup?.codes);
      setSetup(undefined);
    },
    cancel: () => {
      setSetup(undefined);
    },
    finish: () => {
      setCodes(undefined);
    },
    renew: async (proof: TwoFactorProof) => {
      setCodes((await newCodes.mutateAsync(proof)).backupCodes);
    },
  };
}
