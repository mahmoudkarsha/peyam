import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { useRegistration } from "../data/authentication-queries";
import { nextPage, withRedirect } from "../domain/next-page";
import { AuthLink } from "./auth-link";
import { RedirectIfLoggedIn } from "./redirect-if-logged-in";
import { SignUpForm } from "./sign-up-form";

/** `/sign-up`: a new account, when sign-up is on or the visitor was invited. */
export function SignUpPage() {
  const [params] = useSearchParams();
  const invite = params.get("invite") ?? undefined;
  const next = nextPage(params.get("redirect"));
  const registration = useRegistration(invite);

  return (
    <RedirectIfLoggedIn>
      {registration.isAsking ? (
        <LoadingView />
      ) : (
        // When the question fails, the form is shown: the API refuses a sign-up that isn't allowed.
        <SignUp
          isOpen={registration.data?.registrationEnabled ?? true}
          invitedEmail={registration.data?.invitedEmail}
          invite={invite}
          next={next}
        />
      )}
    </RedirectIfLoggedIn>
  );
}

interface SignUpProps {
  isOpen: boolean;
  invitedEmail: string | undefined;
  invite: string | undefined;
  next: string;
}

function SignUp({ isOpen, invitedEmail, invite, next }: SignUpProps) {
  const { t } = useTranslation();
  const signIn = withRedirect("/sign-in", next);
  if (!isOpen && invitedEmail === undefined)
    return <SignUpClosed hadInvite={invite !== undefined} signIn={signIn} />;
  return (
    <AuthCard
      title={t("authentication.signUpTitle")}
      description={
        invitedEmail === undefined
          ? t("authentication.signUpText")
          : t("authentication.invitedText", { email: invitedEmail })
      }
      footer={
        <>
          <span>{t("authentication.haveAccount")}</span>
          <AuthLink to={signIn}>{t("authentication.signIn")}</AuthLink>
        </>
      }
    >
      <SignUpForm next={next} invite={invite} invitedEmail={invitedEmail} />
    </AuthCard>
  );
}

function SignUpClosed({
  hadInvite,
  signIn,
}: {
  hadInvite: boolean;
  signIn: string;
}) {
  const { t } = useTranslation();
  return (
    <AuthCard
      title={t("authentication.closedTitle")}
      description={t(
        hadInvite ? "authentication.closedInvite" : "authentication.closedText",
      )}
    >
      <ButtonLink to={signIn} variant="outline" isWide>
        {t("authentication.backToSignIn")}
      </ButtonLink>
    </AuthCard>
  );
}
