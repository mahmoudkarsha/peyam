import { UserAvatar } from "@newstarters/talk-ui/components/user-avatar";
import { useTranslation } from "react-i18next";
import type { User } from "@/features/authentication";
import { SettingsCard } from "./settings-card";

/** The super admin's name and address. They can't be changed here: this console's address doesn't serve that part of the API. */
export function ProfileCard({ user: { id, name, email } }: { user: User }) {
  const { t } = useTranslation();
  return (
    <SettingsCard title={t("account.profileTitle")}>
      <div className="flex items-center gap-3">
        <UserAvatar name={name} seed={id} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-medium">
            <bdi>{name}</bdi>
          </p>
          <p className="truncate text-sm text-muted-foreground">
            <bdi>{email}</bdi>
          </p>
        </div>
      </div>
    </SettingsCard>
  );
}
