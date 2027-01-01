import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { LanguageMenu } from "@newstarters/talk-ui/components/language-menu";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { KeyRoundIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFirstPassword } from "../data/first-password";
import { useLogOut } from "../data/user-queries";
import { ChangePasswordForm } from "./change-password-form";

/** In place of every page while the password is one that somebody else made. */
export function ChangePasswordView() {
  const { t } = useTranslation();
  const logOut = useLogOut();
  const { remember } = useFirstPassword();
  return (
    <main className="grid min-h-svh content-center justify-items-center gap-4 p-4">
      <LanguageMenu />
      <AuthCard
        icon={KeyRoundIcon}
        title={t("authentication.mustChangeTitle")}
        description={t("authentication.mustChangeText")}
      >
        <ChangePasswordForm
          currentLabel={t("authentication.temporaryPassword")}
          onSaved={remember}
        />
      </AuthCard>
      <Button variant="ghost" onClick={() => void logOut.mutateAsync()}>
        {t("authentication.signOut")}
      </Button>
    </main>
  );
}
