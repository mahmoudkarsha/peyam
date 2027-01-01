import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Label } from "@newstarters/talk-ui/primitives/label";
import { Switch } from "@newstarters/talk-ui/primitives/switch";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useUser } from "@/features/authentication";
import {
  type OrganizationSettings,
  useSaveSettings,
} from "../data/organization-data-queries";
import { SettingsCard } from "./settings-card";
import { errorText } from "@/shared/errors/error-text";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";

/** Whether everybody here needs a second step at the login. Only somebody who has one can ask it of the others. */
export function SecondStepCard({
  settings: { secondStepRequired },
}: {
  settings: OrganizationSettings;
}) {
  const { t } = useTranslation();
  const { data: user } = useUser();
  const id = useId();
  const attempt = useAttempt(errorText);
  const save = useSaveSettings();
  const [isAsking, setAsking] = useState(false);
  const canSwitchOn = user?.hasSecondFactor === true;
  const set = (on: boolean) =>
    attempt(
      save.mutateAsync({ data: { secondStepRequired: on } }),
      t("administration.settingsSaved"),
    );
  return (
    <SettingsCard title={t("administration.secondStepTitle")}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={id}>{t("administration.secondStep")}</Label>
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {t("administration.secondStepHint")}
          </p>
        </div>
        <Switch
          id={id}
          aria-describedby={`${id}-hint`}
          checked={secondStepRequired}
          disabled={save.isPending || (!secondStepRequired && !canSwitchOn)}
          onCheckedChange={(on) => {
            if (on) setAsking(true);
            else void set(false).catch(() => {});
          }}
        />
      </div>
      {!secondStepRequired && !canSwitchOn && <OwnFirst />}
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setAsking}
        title={t("administration.secondStepOnTitle")}
        description={t("administration.secondStepOnText")}
        destructive={false}
        onConfirm={() => set(true)}
      />
    </SettingsCard>
  );
}

function OwnFirst() {
  const { t } = useTranslation();
  return (
    <p className="mt-2 text-sm">
      {t("administration.secondStepOwnFirst")}{" "}
      <Link
        className="inline-flex min-h-6 items-center font-medium underline underline-offset-4"
        to="/account"
      >
        {t("administration.secondStepOwnLink")}
      </Link>
    </p>
  );
}
