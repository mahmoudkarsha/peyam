import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useSignIn } from "../data/authentication-queries";
import { signInSchema } from "../data/authentication-schemas";
import { withRedirect } from "../domain/next-page";
import { AuthLink } from "./auth-link";

/** The login form. An account with a second factor goes on to the page that asks for the code. */
export function SignInForm({ next }: { next: string }) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const signIn = useSignIn();
  const navigate = useNavigate();
  const save = submitForm(form, async (values) => {
    const result = await signIn.mutateAsync(values);
    if (result === "secondFactor")
      await navigate(withRedirect("/two-factor", next));
    if (result === "refused")
      form.setError("root.api", { type: "api", message: "NOT_SUPER_ADMIN" });
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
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
      <div className="justify-self-end text-sm">
        <AuthLink to="/forgot-password">{t("authentication.forgot")}</AuthLink>
      </div>
      <FormFooter
        control={form.control}
        submitLabel={t("authentication.signIn")}
        leavesFreely
        isWide
      />
    </form>
  );
}
