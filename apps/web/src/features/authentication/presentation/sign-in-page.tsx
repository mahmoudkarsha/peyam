import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { useRegistration } from "../data/authentication-queries";
import { nextPage, withRedirect } from "../domain/next-page";
import { AuthLink } from "./auth-link";
import { RedirectIfLoggedIn } from "./redirect-if-logged-in";
import { SignInForm } from "./sign-in-form";

/** `/sign-in`: email and password. The way to a new account is only there while people can sign up. */
export function SignInPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const next = nextPage(params.get("redirect"));
  const registration = useRegistration(undefined);

  // The card comes with its foot at once, so that nothing moves under somebody who types.
  if (registration.isAsking) return <LoadingView />;

  return (
    <RedirectIfLoggedIn>
      <AuthCard
        title={t("authentication.signInTitle")}
        description={t("authentication.signInText")}
        footer={
          registration.data?.registrationEnabled === true ? (
            <>
              <span>{t("authentication.noAccount")}</span>
              <AuthLink to={withRedirect("/sign-up", next)}>
                {t("authentication.createAccount")}
              </AuthLink>
            </>
          ) : (
            <span className="text-muted-foreground">
              {t("authentication.inviteOnly")}
            </span>
          )
        }
      >
        <SignInForm next={next} />
      </AuthCard>
    </RedirectIfLoggedIn>
  );
}
