import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useTranslation } from "react-i18next";
import { useLogOut } from "../data/user-queries";

/** The invitation is for another address than the one that is logged in. */
export function WrongAccount({ email }: { email: string }) {
  const { t } = useTranslation();
  const logOut = useLogOut();
  return (
    <AuthCard
      title={t("invitation.wrongAccountTitle")}
      description={t("invitation.wrongAccountText", { email })}
    >
      <Button
        variant="outline"
        className="w-full"
        disabled={logOut.isPending}
        onClick={() => {
          logOut.mutate();
        }}
      >
        {t("authentication.signOut")}
      </Button>
    </AuthCard>
  );
}
