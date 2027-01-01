import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { SetPasswordForm } from "./set-password-form";

/** `/set-password?token=…`: a new password, with the link of an email or of `scripts/create-super-admin.sh`. */
export function SetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get("token");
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
    <AuthCard title={t("authentication.setTitle")}>
      <SetPasswordForm
        token={token}
        onRefused={() => {
          setRefused(true);
        }}
      />
    </AuthCard>
  );
}
