import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/ui/components/page-header";
import { useForgotPassword } from "../data/authentication-queries";
import { ForgotPasswordForm } from "./forgot-password-form";

/** Sends a link for a new password. It never says whether the address has an account. */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const forgotPassword = useForgotPassword();
  if (forgotPassword.isSuccess) {
    const { email } = forgotPassword.variables;
    return (
      <>
        <PageHeader title={t("authentication.checkEmails")} />
        <p role="status">{t("authentication.resetLinkSent", { email })}</p>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t("authentication.forgotPassword")} />
      <ForgotPasswordForm
        onSubmit={async (values) => {
          await forgotPassword.mutateAsync(values);
        }}
      />
    </>
  );
}
