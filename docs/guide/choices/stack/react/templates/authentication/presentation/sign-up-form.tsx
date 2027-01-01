import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormFooter } from "@/shared/ui/components/form-footer";
import { TextField } from "@/shared/ui/components/text-field";
import {
  signUpSchema,
  type SignUpValues,
} from "../data/authentication-schemas";

/** Props of {@link SignUpForm}. */
export interface SignUpFormProps {
  onSubmit: (values: SignUpValues) => Promise<void>;
}

/** What a visitor types to get an account. */
export function SignUpForm({ onSubmit }: SignUpFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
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
        name="name"
        label={t("authentication.name")}
        autoComplete="name"
      />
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
        hint={t("authentication.passwordHint")}
        type="password"
        autoComplete="new-password"
      />
      <FormFooter
        leavesFreely
        control={form.control}
        submitLabel={t("authentication.signUp")}
      />
    </form>
  );
}
