import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { PageHeader } from "@/shared/ui/components/page-header";
import { useLogIn, useUser } from "../data/authentication-queries";
import { nextPage } from "../domain/next-page";
import { LoginForm } from "./login-form";

/** Where a user logs in, and where the link in the email leads. Then they are back on the page that asked for the login. */
export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [address] = useSearchParams();
  const { data: user } = useUser();
  const logIn = useLogIn();
  const next = nextPage(address.get("next"));
  if (user) return <Navigate to={next} replace />;

  return (
    <>
      <PageHeader title={t("authentication.logIn")} />
      {address.has("error") && (
        <p role="alert" className="mb-6">
          {t("authentication.linkFailed")}
        </p>
      )}
      <LoginForm
        onSubmit={async (values) => {
          await logIn.mutateAsync(values);
          await navigate(next, { replace: true });
        }}
      />
      <p className="mt-6 text-sm">
        <Link to="/sign-up" className="underline">
          {t("authentication.noAccount")}
        </Link>
      </p>
      <p className="mt-2 text-sm">
        <Link to="/forgot-password" className="underline">
          {t("authentication.forgotPassword")}
        </Link>
      </p>
    </>
  );
}
