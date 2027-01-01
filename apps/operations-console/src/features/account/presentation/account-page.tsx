import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { useTranslation } from "react-i18next";
import { useUser } from "@/features/authentication";
import { AppearanceCard } from "./appearance-card";
import { PasswordCard } from "./password-card";
import { ProfileCard } from "./profile-card";
import { TwoFactorCard } from "./two-factor-card";

/** `/account`: who the super admin is, the language and theme of this browser, the password and the second step. */
export function AccountPage() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  if (!user) return null;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={t("account.title")}
        description={t("account.description")}
      />
      <div className="grid gap-6">
        <ProfileCard user={user} />
        <TwoFactorCard isOn={user.hasSecondFactor} />
        <PasswordCard email={user.email} />
        <AppearanceCard />
      </div>
    </div>
  );
}
