import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { PageHeader } from "@/shared/ui/components/page-header";
import { useSignUp } from "../data/authentication-queries";
import { SignUpForm } from "./sign-up-form";

/** Where a visitor makes an account. Afterwards it says to look for the email. */
export function SignUpPage() {
  const { t } = useTranslation();
  const signUp = useSignUp();
  if (signUp.isSuccess) {
    const { email } = signUp.variables;
    return (
      <>
        <PageHeader title={t("authentication.checkEmails")} />
        <p role="status">{t("authentication.linkSent", { email })}</p>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t("authentication.signUp")} />
      <SignUpForm
        onSubmit={async (values) => {
          await signUp.mutateAsync(values);
        }}
      />
      <p className="mt-6 text-sm">
        <Link to="/login" className="underline">
          {t("authentication.hasAccount")}
        </Link>
      </p>
    </>
  );
}
