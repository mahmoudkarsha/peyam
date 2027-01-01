import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import {
  StatusBadge,
  type StatusTone,
} from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@newstarters/talk-ui/primitives/card";
import { useTranslation } from "react-i18next";
import { type Subscription, useSubscription } from "../data/plan-queries";
import { Contact } from "./contact";
import { OtherPlans } from "./other-plans";
import { Usage } from "./usage";

/** `/administration/plan`: the plan, its end, what is used of it, other plans and how to reach the provider. */
export function PlanPage() {
  const { t } = useTranslation();
  const plan = useSubscription();
  return (
    <>
      <PageHeader title={t("plan.title")} description={t("plan.description")} />
      {plan.isError && !plan.data && (
        <LoadError error={plan.error} onRetry={() => void plan.refetch()} />
      )}
      {!plan.data && !plan.isError && <LoadingView />}
      {plan.data && (
        <div className="grid gap-4">
          <CurrentPlan plan={plan.data} />
          <Contact contact={plan.data.contact} />
          <OtherPlans currentId={plan.data.plan.id} />
        </div>
      )}
    </>
  );
}

function CurrentPlan({ plan }: { plan: Subscription }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>
            <bdi>{plan.plan.name}</bdi>
          </h2>
        </CardTitle>
        <CardDescription>
          <State plan={plan} />
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Ends plan={plan} />
        <Usage plan={plan} />
        <p className="text-sm text-muted-foreground">
          {t(plan.limits.recording ? "plan.recordingOn" : "plan.recordingOff")}
        </p>
      </CardContent>
    </Card>
  );
}

const TONES: Record<string, StatusTone> = {
  TRIAL: "info",
  PAID: "success",
  NOTICE: "warning",
  READ_ONLY: "danger",
};

function State({
  plan: { access, paidBy, isCancelled },
}: {
  plan: Subscription;
}) {
  const { t } = useTranslation();
  const state =
    access === "READ_ONLY"
      ? "READ_ONLY"
      : access === "REMINDER"
        ? "NOTICE"
        : paidBy === "TRIAL"
          ? "TRIAL"
          : "PAID";
  return (
    <span className="flex flex-wrap gap-1">
      <StatusBadge
        tone={TONES[state] ?? "neutral"}
        label={t(`plan.state.${state}`)}
      />
      {isCancelled && <StatusBadge label={t("plan.cancelled")} />}
    </span>
  );
}

function Ends({
  plan: { paidUntil, readOnlyFrom, access },
}: {
  plan: Subscription;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <div>
      <p className="font-medium">
        {t("plan.until", { date: format.date(paidUntil) })}
      </p>
      {access !== "READ_ONLY" &&
        readOnlyFrom !== undefined &&
        readOnlyFrom !== paidUntil && (
          <p className="text-sm text-muted-foreground">
            {t("plan.readOnlyFrom", { date: format.date(readOnlyFrom) })}
          </p>
        )}
    </div>
  );
}
