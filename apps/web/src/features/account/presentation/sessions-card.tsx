import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { MonitorIcon, SmartphoneIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import {
  type Session,
  useEndOtherSessions,
  useEndSession,
  useSessions,
} from "../data/session-queries";
import { deviceOf, isHandheld } from "../domain/device";
import { SettingsCard } from "./settings-card";

/** Where the user is logged in, and the way to end what they don't know. */
export function SessionsCard() {
  const { t } = useTranslation();
  const sessions = useSessions();
  const endOthers = useEndOtherSessions();
  const items = sessions.data?.items ?? [];
  return (
    <SettingsCard
      title={t("account.sessionsTitle")}
      description={t("account.sessionsText")}
    >
      {sessions.isPending && <LoadingView />}
      {sessions.isError && (
        <LoadError
          error={sessions.error}
          onRetry={() => void sessions.refetch()}
        />
      )}
      <ul className="divide-y">
        {items.map((session) => (
          <SessionRow key={session.id} session={session} />
        ))}
      </ul>
      {items.length > 1 && (
        <Button
          variant="outline"
          className="mt-4"
          disabled={endOthers.isPending}
          onClick={() => {
            endOthers.mutate(undefined, {
              onSuccess: () => toast.success(t("account.othersEnded")),
              onError: (error) => toast.error(errorText(t, error)),
            });
          }}
        >
          {t("account.endOthers")}
        </Button>
      )}
    </SettingsCard>
  );
}

function SessionRow({ session }: { session: Session }) {
  const { t } = useTranslation();
  const format = useFormat();
  const end = useEndSession();
  const { id, current, userAgent, ipAddress, updatedAt } = session;
  const device = deviceOf(userAgent) ?? t("account.unknownDevice");
  const Icon = isHandheld(userAgent) ? SmartphoneIcon : MonitorIcon;
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0">
      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          <bdi>{device}</bdi>
        </p>
        <p className="text-xs text-muted-foreground">
          {format.relative(updatedAt)}
          {ipAddress !== undefined && (
            <>
              {" · "}
              <bdi>{ipAddress}</bdi>
            </>
          )}
        </p>
      </div>
      {current ? (
        <StatusBadge tone="success" label={t("account.thisDevice")} />
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={end.isPending}
          onClick={() => {
            end.mutate(
              { sessionId: id },
              { onError: (error) => toast.error(errorText(t, error)) },
            );
          }}
        >
          {t("authentication.signOut")}{" "}
          <span className="sr-only">{device}</span>
        </Button>
      )}
    </li>
  );
}
