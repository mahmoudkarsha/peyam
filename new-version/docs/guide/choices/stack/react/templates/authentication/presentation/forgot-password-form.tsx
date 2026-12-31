import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormFooter } from "@/shared/ui/components/form-footer";
import { TextField } from "@/shared/ui/components/text-field";
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "../data/authentication-schemas";

/** Props of {@link ForgotPasswordForm}. */
export interface ForgotPasswordFormProps {
  onSubmit: (values: ForgotPasswordValues) => Promise<void>;
}

/** The address that gets a link for a new password. */
export function ForgotPasswordForm({ onSubmit }: ForgotPasswordFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
  });

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={submitForm(form, onSubmit)}
    >
      <TextField
        form={form}
        name="email"
        label={t("authentication.email")}
        type="email"
        autoComplete="username"
      />
      <FormFooter
        leavesFreely
        control={form.control}
        submitLabel={t("authentication.sendLink")}
      />
    </form>
  );
}
