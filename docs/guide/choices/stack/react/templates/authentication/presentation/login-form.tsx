import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormFooter } from "@/shared/ui/components/form-footer";
import { TextField } from "@/shared/ui/components/text-field";
import { loginSchema, type LoginValues } from "../data/authentication-schemas";

/** Props of {@link LoginForm}. */
export interface LoginFormProps {
  onSubmit: (values: LoginValues) => Promise<void>;
}

/** The email and the password of somebody who has an account. */
export function LoginForm({ onSubmit }: LoginFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(loginSchema),
    defaultValues: { email: "", password: "" },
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
      <TextField
        form={form}
        name="password"
        label={t("authentication.password")}
        type="password"
        autoComplete="current-password"
      />
      <FormFooter
        leavesFreely
        control={form.control}
        submitLabel={t("authentication.logIn")}
      />
    </form>
  );
}
