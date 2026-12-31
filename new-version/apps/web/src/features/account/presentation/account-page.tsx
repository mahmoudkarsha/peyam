import { PageHeader } from "@peyam/ui/components/page-header";
import { useTranslation } from "react-i18next";
import { useUser } from "@/features/authentication";
import { AppearanceCard } from "./appearance-card";
import { PasswordCard } from "./password-card";
import { ProfileCard } from "./profile-card";
import { SessionsCard } from "./sessions-card";
import { TwoFactorCard } from "./two-factor-card";

/** `/account`: the user's name, language, theme, password, second step and logins. */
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
        <ProfileCard name={user.name} email={user.email} />
        <AppearanceCard />
        <PasswordCard email={user.email} />
        <TwoFactorCard isOn={user.hasSecondFactor} />
        <SessionsCard />
      </div>
    </div>
  );
}
