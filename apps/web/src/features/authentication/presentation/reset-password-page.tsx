import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { nextPage } from "../domain/next-page";
import { ResetPasswordForm } from "./reset-password-form";

/**
 * `/reset-password?token=…`: a new password, with the link from the email. With `confirm=1`, somebody opened the link that
 * confirms a new account in another browser: they choose the password here, which proves that the account is theirs.
 */
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get("token");
  const isConfirming = params.has("confirm");
  const [isRefused, setRefused] = useState(false);

  if (token === null || params.has("error") || isRefused) {
    return (
      <AuthCard
        title={t("authentication.expiredTitle")}
        description={t("authentication.expiredText")}
      >
        <ButtonLink to="/forgot-password" isWide>
          {t("authentication.newLink")}
        </ButtonLink>
      </AuthCard>
    );
  }
  return (
    <AuthCard
      title={t(
        isConfirming
          ? "authentication.confirmTitle"
          : "authentication.resetTitle",
      )}
      description={isConfirming && t("authentication.confirmText")}
    >
      <ResetPasswordForm
        token={token}
        next={nextPage(params.get("redirect"))}
        onRefused={() => {
          setRefused(true);
        }}
      />
    </AuthCard>
  );
}
