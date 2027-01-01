import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { ShieldAlertIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useEndSession, useForgetUser } from "../data/user-queries";

/** What somebody sees who is logged in but isn't a super admin: nothing of the platform, and they are signed out. */
export function NotAuthorized() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutate: endSession } = useEndSession();
  const forgetUser = useForgetUser();
  const isEnded = useRef(false);
  useEffect(() => {
    if (isEnded.current) return;
    isEnded.current = true;
    endSession();
  }, [endSession]);

  return (
    <main className="grid min-h-svh content-center justify-items-center p-4">
      <AuthCard
        icon={ShieldAlertIcon}
        title={t("authentication.deniedTitle")}
        description={t("authentication.deniedText")}
      >
        <Button
          className="w-full"
          onClick={() => {
            forgetUser();
            void navigate("/sign-in");
          }}
        >
          {t("authentication.backToSignIn")}
        </Button>
      </AuthCard>
    </main>
  );
}
