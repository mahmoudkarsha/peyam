import { CodeForm } from "@newstarters/talk-ui/components/auth/code-form";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import {
  type SignInResult,
  useVerifySecondFactor,
} from "../data/authentication-queries";

/** The second step with the six digits of the authenticator app. */
export function AppCodeForm({
  onChecked,
}: {
  onChecked: (result: SignInResult) => Promise<void>;
}) {
  const { t } = useTranslation();
  const verify = useVerifySecondFactor();
  return (
    <CodeForm
      label={t("twoFactor.code")}
      submitLabel={t("twoFactor.confirm")}
      isBusy={verify.isPending}
      error={verify.isError ? errorText(t, verify.error) : undefined}
      onCode={(code) => {
        verify.mutate(
          { code, isRecovery: false },
          { onSuccess: (result) => void onChecked(result) },
        );
      }}
    />
  );
}
