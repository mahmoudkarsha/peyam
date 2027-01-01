import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loaded } from "@/shared/ui/loaded";
import { SectionCard } from "@/shared/ui/section-card";
import {
  type CustomerSubscription,
  useCustomerSubscription,
} from "../data/subscription-queries";
import { ChangeSubscriptionDialog } from "./change-subscription-dialog";
import { PlanStateBadges } from "./plan-state";
import { Usage } from "./usage";

/** The plan of a customer: which, until when, and how much of it is used. A deleted customer can't be changed. */
export function CustomerPlanCard({
  customerId,
  isDeleted,
}: {
  customerId: string;
  isDeleted: boolean;
}) {
  const { t } = useTranslation();
  const subscription = useCustomerSubscription(customerId);
  const [isChanging, setChanging] = useState(false);
  return (
    <SectionCard title={t("subscriptions.title")}>
      <Loaded query={subscription}>
        {(data) => (
          <div className="grid gap-4">
            <Facts subscription={data} />
            <Usage subscription={data} />
            {!isDeleted && (
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => {
                  setChanging(true);
                }}
              >
                {t("subscriptions.change")}
              </Button>
            )}
            {isChanging && (
              <ChangeSubscriptionDialog
                subscription={data}
                onClose={() => {
                  setChanging(false);
                }}
              />
            )}
          </div>
        )}
      </Loaded>
    </SectionCard>
  );
}

function Facts({ subscription }: { subscription: CustomerSubscription }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { plan, nextPlan, paidUntil, readOnlyFrom, limits, note } =
    subscription;
  const day = (moment: string) => format.date(moment);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-lg font-semibold">
          <bdi>{plan.name}</bdi>
        </p>
        <PlanStateBadges subscription={subscription} />
      </div>
      <p>{t("subscriptions.paidUntil", { date: day(paidUntil) })}</p>
      {readOnlyFrom !== paidUntil && (
        <p className="text-sm text-muted-foreground">
          {t("subscriptions.readOnlyFrom", { date: day(readOnlyFrom) })}
        </p>
      )}
      {nextPlan && (
        <p className="text-sm">
          {t("subscriptions.nextPlan", {
            plan: nextPlan.name,
            date: day(paidUntil),
          })}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {t(
          limits.recording
            ? "subscriptions.recordingOn"
            : "subscriptions.recordingOff",
        )}
        {Object.keys(subscription.extraLimits).length > 0 && (
          <> · {t("subscriptions.ownLimits")}</>
        )}
      </p>
      {note !== undefined && note !== "" && (
        <p className="text-sm break-words">
          {t("subscriptions.note")}: <bdi>{note}</bdi>
        </p>
      )}
    </div>
  );
}
