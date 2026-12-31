import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormFooter } from "@/shared/ui/components/form-footer";
import { TextField } from "@/shared/ui/components/text-field";
import {
  setPasswordSchema,
  type SetPasswordValues,
} from "../data/authentication-schemas";

/** Props of {@link SetPasswordForm}. */
export interface SetPasswordFormProps {
  onSubmit: (values: SetPasswordValues) => Promise<void>;
}

/** The new password of somebody who opened the link in the email. */
export function SetPasswordForm({ onSubmit }: SetPasswordFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(setPasswordSchema),
    defaultValues: { password: "" },
    mode: "onTouched",
  });

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={submitForm(form, onSubmit, { PASSWORD_TOO_SHORT: "password" })}
    >
      <TextField
        form={form}
        name="password"
        label={t("authentication.newPassword")}
        hint={t("authentication.passwordHint")}
        type="password"
        autoComplete="new-password"
      />
      <FormFooter
        leavesFreely
        control={form.control}
        submitLabel={t("authentication.setPassword")}
      />
    </form>
  );
}
