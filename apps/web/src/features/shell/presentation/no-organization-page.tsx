import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { BuildingIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useLogOut, useUser } from "@/features/authentication";

/** `/no-organization`: somebody is logged in, and no organization has them as a member. */
export function NoOrganizationPage() {
  const { t } = useTranslation();
  const { data: user, refetch, isFetching } = useUser();
  const logOut = useLogOut();
  const navigate = useNavigate();
  return (
    <AuthCard
      icon={BuildingIcon}
      title={t("organization.noneTitle")}
      description={t("organization.noneText", { email: user?.email ?? "" })}
    >
      <div className="grid gap-2">
        <Button disabled={isFetching} onClick={() => void refetch()}>
          {t("organization.checkAgain")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            void logOut.mutateAsync().then(() => navigate("/sign-in"));
          }}
        >
          {t("authentication.signOut")}
        </Button>
      </div>
    </AuthCard>
  );
}
