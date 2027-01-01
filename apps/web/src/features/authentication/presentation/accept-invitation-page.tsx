import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { isRefusal } from "@/shared/errors/error-code";
import { type Invitation, useInvitation } from "../data/invitation-queries";
import { useUser } from "../data/user-queries";
import { withRedirect } from "../domain/next-page";
import { InvitationAnswer } from "./invitation-answer";
import { InvitationSignUpForm } from "./invitation-sign-up-form";
import { WrongAccount } from "./wrong-account";

/** `/invite/:token`: the link in the email of an invitation to an organization. */
export function AcceptInvitationPage() {
  const { token = "" } = useParams();
  const user = useUser();
  const invitation = useInvitation(token);
  if (user.isPending || invitation.isPending) return <LoadingView />;
  if (invitation.isError) {
    // A refusal: there is no such link. Anything else may work next time.
    return isRefusal(invitation.error) ? (
      <Unavailable reason="unknown" />
    ) : (
      <LoadError
        error={invitation.error}
        onRetry={() => void invitation.refetch()}
      />
    );
  }
  const { status, email } = invitation.data;
  if (status !== "PENDING") return <Unavailable reason={status} />;
  if (!user.data) return <Welcome token={token} invitation={invitation.data} />;
  if (user.data.email.toLowerCase() !== email.toLowerCase())
    return <WrongAccount email={user.data.email} />;
  return <InvitationAnswer token={token} invitation={invitation.data} />;
}

/** For a visitor: the login when the address has an account, else the new account right here. Both lead to the organization. */
function Welcome({
  token,
  invitation,
}: {
  token: string;
  invitation: Invitation;
}) {
  const { t } = useTranslation();
  const { organizationName, email, role, invitedByName, accountExists } =
    invitation;
  return (
    <AuthCard
      title={t("invitation.title", { organization: organizationName })}
      description={t("invitation.text", {
        email,
        role: t(`roles.${role}`),
        inviter: invitedByName,
      })}
    >
      {accountExists ? (
        <div className="grid gap-4">
          <p>{t("invitation.hasAccount")}</p>
          <ButtonLink
            size="lg"
            isWide
            to={withRedirect("/sign-in", `/invite/${token}`)}
          >
            {t("authentication.signIn")}
          </ButtonLink>
        </div>
      ) : (
        <InvitationSignUpForm token={token} email={email} />
      )}
    </AuthCard>
  );
}

const TITLES = {
  ACCEPTED: "invitation.usedTitle",
  REVOKED: "invitation.revokedTitle",
  EXPIRED: "invitation.expiredTitle",
  unknown: "invitation.unavailableTitle",
} as const;

const TEXTS = {
  ACCEPTED: "invitation.usedText",
  REVOKED: "invitation.revokedText",
  EXPIRED: "invitation.expiredText",
  unknown: "invitation.unavailableText",
} as const;

function Unavailable({ reason }: { reason: keyof typeof TITLES }) {
  const { t } = useTranslation();
  return (
    <AuthCard title={t(TITLES[reason])} description={t(TEXTS[reason])}>
      <ButtonLink to="/" variant="outline" isWide>
        {t("page.home")}
      </ButtonLink>
    </AuthCard>
  );
}
