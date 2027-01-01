import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { PageHeader } from "@/shared/ui/components/page-header";
import { useSetPassword } from "../data/authentication-queries";
import { SetPasswordForm } from "./set-password-form";

/** Where the link for a password leads: a forgotten one, an invitation, or the first administrator. */
export function SetPasswordPage() {
  const { t } = useTranslation();
  const [address] = useSearchParams();
  const setPassword = useSetPassword();
  const token = address.get("token");

  if (setPassword.isSuccess) {
    return (
      <>
        <PageHeader title={t("authentication.passwordSet")} />
        <Link to="/login" className="underline">
          {t("authentication.logIn")}
        </Link>
      </>
    );
  }
  // Better Auth leads here with `?error=…` and without a token when the link is too old.
  if (token === null) {
    return (
      <>
        <PageHeader title={t("authentication.setPassword")} />
        <p role="alert" className="mb-6">
          {t("errors.INVALID_TOKEN")}
        </p>
        <Link to="/forgot-password" className="underline">
          {t("authentication.newLink")}
        </Link>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t("authentication.setPassword")} />
      <SetPasswordForm
        onSubmit={async ({ password }) => {
          await setPassword.mutateAsync({ token, newPassword: password });
        }}
      />
    </>
  );
}
