import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { FieldError } from "@newstarters/talk-ui/primitives/field";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { errorText } from "@/shared/errors/error-text";
import {
  type Invitation,
  useAcceptInvitation,
} from "../data/invitation-queries";

/** Props of {@link InvitationAnswer}. */
export interface InvitationAnswerProps {
  token: string;
  invitation: Invitation;
}

/** The invitation, for the person it was sent to. */
export function InvitationAnswer({ token, invitation }: InvitationAnswerProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const accept = useAcceptInvitation(token);
  const { organizationName, email, role, invitedByName } = invitation;
  return (
    <AuthCard
      title={t("invitation.title", { organization: organizationName })}
      description={t("invitation.text", {
        email,
        role: t(`roles.${role}`),
        inviter: invitedByName,
      })}
    >
      <div className="grid gap-4">
        {accept.isError && (
          <FieldError>{errorText(t, accept.error)}</FieldError>
        )}
        <Button
          size="lg"
          disabled={accept.isPending}
          onClick={() => {
            // Not a callback of `mutate`: this card is gone while the new organization is loaded, and that one with it.
            void accept.mutateAsync().then(
              () => navigate("/"),
              () => {}, // the card says why
            );
          }}
        >
          {t("invitation.accept")}
        </Button>
      </div>
    </AuthCard>
  );
}
