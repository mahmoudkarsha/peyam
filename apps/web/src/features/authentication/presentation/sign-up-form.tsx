import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useSignUp } from "../data/authentication-queries";
import { signUpSchema } from "../data/authentication-schemas";
import { withRedirect } from "../domain/next-page";

const formSchema = signUpSchema.omit({ locale: true });

/** Props of {@link SignUpForm}. */
export interface SignUpFormProps {
  next: string;
  invite: string | undefined;
  /** The address of the invitation. It can't be changed. */
  invitedEmail: string | undefined;
}

/** The form of a new account. After it, the address is confirmed by email. */
export function SignUpForm({ next, invite, invitedEmail }: SignUpFormProps) {
  const { t } = useTranslation();
  const [language] = useLanguage();
  const form = useForm({
    resolver: formResolver(formSchema),
    defaultValues: { name: "", email: invitedEmail ?? "", password: "" },
  });
  const signUp = useSignUp(next, invite);
  const navigate = useNavigate();
  const email = useWatch({ control: form.control, name: "email" });
  const save = submitForm(form, async (values) => {
    await signUp.mutateAsync({ ...values, locale: language });
    await navigate(
      withRedirect("/verify-email", next, { email: values.email }),
    );
  });

  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <TextField
        form={form}
        name="name"
        label={t("authentication.name")}
        autoComplete="name"
      />
      <TextField
        form={form}
        name="email"
        type="email"
        dir="ltr"
        label={t("authentication.email")}
        autoComplete="email"
        readOnly={invitedEmail !== undefined}
      />
      <PasswordField
        form={form}
        name="password"
        kind="new"
        label={t("authentication.password")}
        strength={{ email }}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("authentication.createAccount")}
        leavesFreely
        isWide
      />
    </form>
  );
}
