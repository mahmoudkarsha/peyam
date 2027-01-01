import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { toDecimal } from "@newstarters/talk-ui/format/money";
import { formatStorage } from "@newstarters/talk-ui/format/storage";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@newstarters/talk-ui/primitives/card";
import { useTranslation } from "react-i18next";
import { type OfferedPlan, useOfferedPlans } from "../data/plan-queries";

/** The other plans that one can ask for. */
export function OtherPlans({ currentId }: { currentId: string }) {
  const { t } = useTranslation();
  const plans = useOfferedPlans();
  if (plans.isError)
    return (
      <LoadError error={plans.error} onRetry={() => void plans.refetch()} />
    );
  const others = (plans.data?.items ?? []).filter(({ id }) => id !== currentId);
  if (others.length === 0) return null;
  return (
    <section aria-labelledby="other-plans" className="grid gap-3">
      <h2 id="other-plans" className="text-lg font-semibold">
        {t("plan.otherPlans")}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {others.map((plan) => (
          <li key={plan.id} className="min-w-0">
            <Offer plan={plan} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Offer({ plan }: { plan: OfferedPlan }) {
  const { t } = useTranslation();
  const format = useFormat();
  const [language] = useLanguage();
  const { members, storageBytes, recording } = plan.limits;
  const { price } = plan;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <h3 className="break-words">
            <bdi>{plan.name}</bdi>
          </h3>
        </CardTitle>
        {plan.description !== undefined && (
          <CardDescription>
            <bdi>{plan.description}</bdi>
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid gap-1 text-sm">
          {price && (
            <p className="text-lg font-semibold">
              {t("plan.perMonth", {
                price: format.money(
                  toDecimal(price.amountMinor, price.currency),
                  price.currency,
                ),
              })}
            </p>
          )}
          <p>
            {members === null
              ? t("plan.anyPeople")
              : t("plan.upToPeople", { count: members })}
          </p>
          <p>
            {storageBytes === null
              ? t("plan.anyStorage")
              : t("plan.someStorage", {
                  size: formatStorage(storageBytes, language),
                })}
          </p>
          <p>{t(recording ? "plan.recordingOn" : "plan.recordingOff")}</p>
        </div>
      </CardContent>
    </Card>
  );
}
