import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useVerifySecondFactor } from "../data/authentication-queries";
import { recoveryCodeSchema } from "../data/authentication-schemas";

/** The second step for somebody without their authenticator app. Each recovery code works once. */
export function RecoveryCodeForm({
  onLoggedIn,
}: {
  onLoggedIn: () => Promise<void> | void;
}) {
  const { t } = useTranslation();
  const verify = useVerifySecondFactor();
  const form = useForm({
    resolver: formResolver(recoveryCodeSchema),
    defaultValues: { code: "" },
  });
  const save = submitForm(form, async ({ code }) => {
    await verify.mutateAsync({ code, isRecovery: true });
    await onLoggedIn();
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <TextField
        form={form}
        name="code"
        dir="ltr"
        label={t("twoFactor.recoveryCode")}
        autoComplete="off"
      />
      <FormFooter
        control={form.control}
        submitLabel={t("twoFactor.confirm")}
        leavesFreely
        isWide
      />
    </form>
  );
}
