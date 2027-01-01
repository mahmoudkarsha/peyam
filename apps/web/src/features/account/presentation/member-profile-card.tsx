import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { CopyButton } from "@newstarters/talk-ui/components/copy-button";
import { useTranslation } from "react-i18next";
import { useOwnProfile } from "@/features/authentication";
import { OwnBio } from "./own-bio";
import { OwnPicture } from "./own-picture";
import { SettingsCard } from "./settings-card";

/** What colleagues of the organization see: the picture, the handle and the bio. */
export function MemberProfileCard({ organization }: { organization: string }) {
  const { t } = useTranslation();
  const profile = useOwnProfile();
  return (
    <SettingsCard
      title={t("account.memberTitle", { organization })}
      description={t("account.memberText")}
    >
      {profile.isPending && <LoadingView />}
      {profile.isError && !profile.data && (
        <LoadError
          error={profile.error}
          onRetry={() => void profile.refetch()}
        />
      )}
      {profile.data && (
        <div className="grid gap-4">
          <OwnPicture profile={profile.data} />
          {profile.data.handle !== undefined && (
            <Handle handle={profile.data.handle} />
          )}
          <OwnBio bio={profile.data.bio ?? ""} />
        </div>
      )}
    </SettingsCard>
  );
}

/** The own handle, by which others find them. Only an administrator changes it. */
function Handle({ handle }: { handle: string }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-1">
      <p className="font-medium">{t("account.handle")}</p>
      <p className="flex items-center gap-2">
        <bdi dir="ltr" className="break-all">
          @{handle}
        </bdi>
        <CopyButton value={`@${handle}`} label={t("account.copyHandle")} />
      </p>
      <p className="text-sm text-muted-foreground">{t("account.handleHint")}</p>
    </div>
  );
}
