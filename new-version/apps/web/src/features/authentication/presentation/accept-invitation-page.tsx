import { AuthCard } from "@peyam/ui/components/auth/auth-card";
import { ButtonLink } from "@peyam/ui/components/button-link";
import { LoadError } from "@peyam/ui/components/load-error";
import { LoadingView } from "@peyam/ui/components/loading-view";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { isRefusal } from "@/shared/errors/error-code";
import { type Invitation, useInvitation } from "../data/invitation-queries";
import { useUser } from "../data/user-queries";
import { withRedirect } from "../domain/next-page";
import { InvitationAnswer } from "./invitation-answer";
import { WrongAccount } from "./wrong-account";

/** `/accept-invitation?token=…`: the link in the email of an invitation to an organization. */
export function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  return token === null ? <Unavailable /> : <InvitationView token={token} />;
}

function InvitationView({ token }: { token: string }) {
  const user = useUser();
  const invitation = useInvitation(token);
  if (user.isPending || invitation.isPending) return <LoadingView />;
  if (invitation.isError) {
    // A refusal: it is used up, revoked or too old. Anything else may work next time.
    return isRefusal(invitation.error) ? (
      <Unavailable />
    ) : (
      <LoadError
        error={invitation.error}
        onRetry={() => void invitation.refetch()}
      />
    );
  }
  if (!user.data) return <Welcome token={token} invitation={invitation.data} />;
  const { email } = user.data;
  if (email.toLowerCase() !== invitation.data.email.toLowerCase())
    return <WrongAccount email={email} />;
  return <InvitationAnswer token={token} invitation={invitation.data} />;
}

/** For a visitor: the way to the login, or to a new account. Both lead back here. */
function Welcome({
  token,
  invitation: { organizationName, email, role, hasAccount },
}: {
  token: string;
  invitation: Invitation;
}) {
  const { t } = useTranslation();
  const here = withRedirect("/accept-invitation", "/", { token });
  return (
    <AuthCard
      title={t("invitation.title", { organization: organizationName })}
      description={t("invitation.text", { email, role: t(`roles.${role}`) })}
    >
      <div className="grid gap-4">
        {hasAccount && <p>{t("invitation.hasAccount")}</p>}
        {hasAccount ? (
          <ButtonLink size="lg" isWide to={withRedirect("/sign-in", here)}>
            {t("authentication.signIn")}
          </ButtonLink>
        ) : (
          <ButtonLink
            size="lg"
            isWide
            to={withRedirect("/sign-up", here, { invite: token })}
          >
            {t("authentication.createAccount")}
          </ButtonLink>
        )}
      </div>
    </AuthCard>
  );
}

function Unavailable() {
  const { t } = useTranslation();
  return (
    <AuthCard
      title={t("invitation.unavailableTitle")}
      description={t("invitation.unavailableText")}
    >
      <ButtonLink to="/" variant="outline" isWide>
        {t("page.home")}
      </ButtonLink>
    </AuthCard>
  );
}
