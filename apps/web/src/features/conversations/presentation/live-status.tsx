import { Notice } from "@newstarters/talk-ui/components/notice";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { CloudOffIcon, RefreshCwIcon, ShieldAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LiveState } from "@/shared/live/connection";
import { useStore } from "@/shared/live/external-store";
import { liveState, retryLive } from "@/shared/live/live";

/** Says so when nothing new arrives, and why. */
export function LiveStatus() {
  const { t } = useTranslation();
  const state = useStore(liveState);
  const problem = problemOf(state);
  return (
    <div role="status" className="px-2 empty:hidden">
      {problem === "suspended" && (
        <Notice icon={ShieldAlertIcon} tone="danger">
          {t("errors.ORGANIZATION_SUSPENDED")}
        </Notice>
      )}
      {problem === "offline" && (
        <Notice icon={CloudOffIcon} tone="warning">
          {t("chats.offlineNotice")}
        </Notice>
      )}
      {problem === "stopped" && (
        <Notice
          icon={RefreshCwIcon}
          tone="warning"
          action={
            <Button variant="outline" size="sm" onClick={retryLive}>
              {t("chats.connectAgain")}
            </Button>
          }
        >
          {t("chats.stopped")}
        </Notice>
      )}
    </div>
  );
}

function problemOf(
  state: LiveState,
): "suspended" | "offline" | "stopped" | undefined {
  if (state.status === "offline") return "offline";
  if (state.status === "refused")
    return state.code === "ORGANIZATION_SUSPENDED" ? "suspended" : "stopped";
  if (state.status !== "ended") return undefined;
  if (state.reason === "ORGANIZATION_SUSPENDED") return "suspended";
  return state.reason === "TOO_MANY_MESSAGES" ? "stopped" : undefined;
}
