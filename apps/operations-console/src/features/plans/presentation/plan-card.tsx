import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { toDecimal } from "@newstarters/talk-ui/format/money";
import { formatStorage } from "@newstarters/talk-ui/format/storage";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@newstarters/talk-ui/primitives/card";
import { useTranslation } from "react-i18next";
import type { Plan } from "../data/plan-queries";
import { PlanActions } from "./plan-actions";

/** One plan with its limits, and what can be done with it. */
export function PlanCard({ plan, onEdit }: { plan: Plan; onEdit: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <h2 className="break-words">
            <bdi>{plan.name}</bdi>
          </h2>
        </CardTitle>
        {plan.description !== undefined && (
          <CardDescription>
            <bdi>{plan.description}</bdi>
          </CardDescription>
        )}
        <div className="flex flex-wrap gap-1">
          <Badges plan={plan} />
        </div>
      </CardHeader>
      <CardContent className="flex-1">
        <Facts plan={plan} />
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onEdit}>
          {t("plans.edit")}
          <span className="sr-only"> {plan.name}</span>
        </Button>
        <PlanActions plan={plan} />
      </CardFooter>
    </Card>
  );
}

function Badges({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  return (
    <>
      {plan.isDefault && (
        <StatusBadge tone="info" label={t("plans.isDefault")} />
      )}
      {plan.retiredAt !== undefined && (
        <StatusBadge tone="warning" label={t("plans.retired")} />
      )}
      {!plan.isVisible && <StatusBadge label={t("plans.hidden")} />}
    </>
  );
}

function Facts({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const format = useFormat();
  const [language] = useLanguage();
  const { members, storageBytes, recording } = plan.limits;
  const { price } = plan;
  const rows = [
    [
      t("plans.pricePerMonth"),
      price
        ? format.money(
            toDecimal(price.amountMinor, price.currency),
            price.currency,
          )
        : t("plans.noPrice"),
    ],
    [
      t("plans.members"),
      members === null ? t("plans.unlimited") : format.number(members),
    ],
    [
      t("plans.storageLabel"),
      storageBytes === null
        ? t("plans.unlimited")
        : formatStorage(storageBytes, language),
    ],
    [
      t("plans.recording"),
      t(recording ? "plans.included" : "plans.notIncluded"),
    ],
    [t("plans.trialDays"), format.number(plan.trialDays)],
    [t("plans.customers"), format.number(plan.customerCount)],
  ];
  return (
    <dl className="divide-y text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-4 py-1.5">
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="text-end font-medium">
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}
