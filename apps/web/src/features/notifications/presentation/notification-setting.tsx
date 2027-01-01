import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { Label } from "@newstarters/talk-ui/primitives/label";
import { Switch } from "@newstarters/talk-ui/primitives/switch";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useUser } from "@/features/authentication";
import { errorText } from "@/shared/errors/error-text";
import {
  isPushSupported,
  useIsPushOn,
  usePushSettings,
  useSwitchPush,
} from "../data/push-queries";

/** Whether this browser gets notifications: a switch, or why there is none. */
export function NotificationSetting() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  if (!isPushSupported()) return <Why>{t("notifications.unsupported")}</Why>;
  return user ? <ForServer userId={user.id} /> : null;
}

function Why({ children }: { children: string }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function ForServer({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const settings = usePushSettings();
  if (settings.isPending) return <LoadingView />;
  if (settings.isError)
    return (
      <LoadError
        error={settings.error}
        onRetry={() => void settings.refetch()}
      />
    );
  const { webPushEnabled, webPushPublicKey } = settings.data;
  if (!webPushEnabled || webPushPublicKey === undefined)
    return <Why>{t("notifications.off")}</Why>;
  return <PushSwitch userId={userId} publicKey={webPushPublicKey} />;
}

function PushSwitch({
  userId,
  publicKey,
}: {
  userId: string;
  publicKey: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const isOn = useIsPushOn(userId);
  const change = useSwitchPush(userId, publicKey);
  // The browser doesn't ask again after a "no": only its own settings change that.
  if (Notification.permission === "denied")
    return <Why>{t("notifications.denied")}</Why>;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <Label htmlFor={id}>{t("notifications.switch")}</Label>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {t("notifications.hint")}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-hint`}
        checked={change.isPending ? change.variables : (isOn.data ?? false)}
        disabled={isOn.isPending || change.isPending}
        onCheckedChange={(on) => {
          change.mutate(on, {
            onError: (error) => toast.error(errorText(t, error)),
          });
        }}
      />
    </div>
  );
}
