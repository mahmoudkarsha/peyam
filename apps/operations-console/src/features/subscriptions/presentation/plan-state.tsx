import {
  StatusBadge,
  type StatusTone,
} from "@newstarters/talk-ui/components/status-badge";
import { useTranslation } from "react-i18next";
import type { CustomerSubscription } from "../data/subscription-queries";
import { type PlanState, stateOf } from "../data/state";

const TONES: Record<PlanState, StatusTone> = {
  TRIAL: "info",
  PAID: "success",
  NOTICE: "warning",
  READ_ONLY: "danger",
};

/** Trial, paid, notice time or read-only, and whether it was cancelled. */
export function PlanStateBadges({
  subscription,
}: {
  subscription: CustomerSubscription;
}) {
  const { t } = useTranslation();
  const state = stateOf(subscription);
  return (
    <span className="flex flex-wrap gap-1">
      <StatusBadge
        tone={TONES[state]}
        label={t(`subscriptions.state.${state}`)}
      />
      {subscription.isCancelled && (
        <StatusBadge label={t("subscriptions.cancelled")} />
      )}
    </span>
  );
}
