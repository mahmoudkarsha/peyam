import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { FieldError } from "@newstarters/talk-ui/primitives/field";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import type { SignInResult } from "../data/authentication-queries";
import { nextPage, withRedirect } from "../domain/next-page";
import { AppCodeForm } from "./app-code-form";
import { AuthLink } from "./auth-link";
import { RecoveryCodeForm } from "./recovery-code-form";

/** `/two-factor`: the second step of a login, with a code of the authenticator app or a recovery code. */
export function TwoFactorPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = nextPage(params.get("redirect"));
  const [isRecovery, setRecovery] = useState(false);
  const [isRefused, setRefused] = useState(false);
  const goOn = async (result: SignInResult) => {
    setRefused(result === "refused");
    if (result === "loggedIn") await navigate(next, { replace: true });
  };
  const Form = isRecovery ? RecoveryCodeForm : AppCodeForm;

  return (
    <AuthCard
      icon={ShieldCheckIcon}
      title={t("twoFactor.title")}
      description={t(isRecovery ? "twoFactor.recoveryText" : "twoFactor.text")}
      footer={
        <AuthLink to={withRedirect("/sign-in", next)}>
          {t("authentication.backToSignIn")}
        </AuthLink>
      }
    >
      <div className="grid gap-4">
        {isRefused && <FieldError>{t("errors.NOT_SUPER_ADMIN")}</FieldError>}
        <Form onChecked={goOn} />
        <Button
          variant="link"
          onClick={() => {
            setRecovery(!isRecovery);
          }}
        >
          {t(isRecovery ? "twoFactor.useApp" : "twoFactor.useRecovery")}
        </Button>
      </div>
    </AuthCard>
  );
}
