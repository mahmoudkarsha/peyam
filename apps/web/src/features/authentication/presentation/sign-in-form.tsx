import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { codeOf } from "@/shared/errors/error-code";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useSignIn } from "../data/authentication-queries";
import {
  signInSchema,
  type SignInValues,
} from "../data/authentication-schemas";
import { withRedirect } from "../domain/next-page";

/**
 * The login form. An account that isn't confirmed goes to the page that sends the email again, and one with a second
 * factor to the page that asks for the code.
 */
export function SignInForm({ next }: { next: string }) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const save = useSubmitSignIn(next);
  return (
    <form noValidate onSubmit={submitForm(form, save)} className="grid gap-4">
      <TextField
        form={form}
        name="email"
        type="email"
        dir="ltr"
        label={t("authentication.email")}
        autoComplete="username"
      />
      <PasswordField
        form={form}
        name="password"
        kind="current"
        label={t("authentication.password")}
      />
      <Link
        className="inline-flex min-h-6 items-center justify-self-end text-sm underline-offset-4 hover:underline"
        to="/forgot-password"
      >
        {t("authentication.forgot")}
      </Link>
      <FormFooter
        control={form.control}
        submitLabel={t("authentication.signIn")}
        leavesFreely
        isWide
      />
    </form>
  );
}

function useSubmitSignIn(next: string) {
  const signIn = useSignIn(next);
  const navigate = useNavigate();
  return async (values: SignInValues) => {
    try {
      const { needsSecondFactor } = await signIn.mutateAsync(values);
      if (needsSecondFactor) await navigate(withRedirect("/two-factor", next));
    } catch (error) {
      if (codeOf(error) !== "EMAIL_NOT_VERIFIED") throw error;
      await navigate(
        withRedirect("/verify-email", next, { email: values.email }),
      );
    }
  };
}
