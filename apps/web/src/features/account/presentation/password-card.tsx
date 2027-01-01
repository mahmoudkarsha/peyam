import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ChangePasswordForm } from "@/features/authentication";
import { SettingsCard } from "./settings-card";

/** Changes the password. The user's other devices are logged out by it. */
export function PasswordCard({ email }: { email: string }) {
  const { t } = useTranslation();
  // A new form after each change: the passwords don't stay on the page.
  const [saved, setSaved] = useState(0);
  return (
    <SettingsCard
      title={t("account.passwordTitle")}
      description={t("account.passwordText")}
    >
      <div className="max-w-sm">
        <ChangePasswordForm
          key={saved}
          email={email}
          currentLabel={t("authentication.currentPassword")}
          onSaved={() => {
            setSaved(saved + 1);
            toast.success(t("authentication.passwordSaved"));
          }}
        />
      </div>
    </SettingsCard>
  );
}
