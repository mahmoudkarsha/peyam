import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { PackageIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loaded } from "@/shared/ui/loaded";
import { type Plan, usePlans } from "../data/plan-queries";
import { PlanCard } from "./plan-card";
import { PlanDialog } from "./plan-dialog";

/** `/plans`: what customers can have. */
export function PlansPage() {
  const { t } = useTranslation();
  const plans = usePlans();
  // `null`: a new one.
  const [editing, setEditing] = useState<Plan | null>();
  return (
    <>
      <PageHeader
        title={t("menu.plans")}
        description={t("plans.description")}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
            }}
          >
            {t("plans.new")}
          </Button>
        }
      />
      <Loaded query={plans}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState icon={PackageIcon} title={t("list.nothingFound")} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((plan) => (
                <li key={plan.id} className="min-w-0">
                  <PlanCard
                    plan={plan}
                    onEdit={() => {
                      setEditing(plan);
                    }}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
      {editing !== undefined && (
        <PlanDialog
          plan={editing ?? undefined}
          onClose={() => {
            setEditing(undefined);
          }}
        />
      )}
    </>
  );
}
