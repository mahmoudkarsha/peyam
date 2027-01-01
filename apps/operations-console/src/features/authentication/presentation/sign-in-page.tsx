import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { nextPage } from "../domain/next-page";
import { RedirectIfLoggedIn } from "./redirect-if-logged-in";
import { SignInForm } from "./sign-in-form";

/** `/sign-in`: email and password. There is no sign-up (OPS-SETUP-01). */
export function SignInPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  return (
    <RedirectIfLoggedIn>
      <AuthCard
        title={t("authentication.signInTitle")}
        description={t("authentication.signInText")}
      >
        <SignInForm next={nextPage(params.get("redirect"))} />
      </AuthCard>
    </RedirectIfLoggedIn>
  );
}
