import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import {
  type Plan,
  useBringBack,
  useChangePlan,
  useRemovePlan,
  useRetire,
} from "../data/plan-queries";

/** Retire and bring back, make the default, delete. The default plan can be neither retired nor deleted. */
export function PlanActions({ plan }: { plan: Plan }) {
  if (plan.isDefault) return null;
  return plan.retiredAt === undefined ? (
    <>
      <MakeDefault plan={plan} />
      <Retire plan={plan} />
      <Remove plan={plan} />
    </>
  ) : (
    <>
      <BringBack plan={plan} />
      <Remove plan={plan} />
    </>
  );
}

function Action({
  plan,
  label,
  title,
  text,
  done,
  destructive = false,
  run,
}: {
  plan: Plan;
  label: string;
  title: string;
  text: ReactNode;
  done: string;
  destructive?: boolean;
  run: () => Promise<unknown>;
}) {
  const attempt = useAttempt(errorText);
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          {label}
          <span className="sr-only"> {plan.name}</span>
        </Button>
      }
      title={title}
      description={text}
      confirmLabel={label}
      destructive={destructive}
      onConfirm={() => attempt(run(), done)}
    />
  );
}

function MakeDefault({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const change = useChangePlan();
  return (
    <Action
      plan={plan}
      label={t("plans.makeDefault")}
      title={t("plans.makeDefaultTitle", { name: plan.name })}
      text={t("plans.makeDefaultText")}
      done={t("plans.saved")}
      run={() =>
        change.mutateAsync({
          planId: plan.id,
          data: { version: plan.version, isDefault: true },
        })
      }
    />
  );
}

function Retire({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const retire = useRetire();
  return (
    <Action
      plan={plan}
      label={t("plans.retire")}
      title={t("plans.retireTitle", { name: plan.name })}
      text={t("plans.retireText", { count: plan.customerCount })}
      done={t("plans.saved")}
      destructive
      run={() => retire.mutateAsync({ planId: plan.id })}
    />
  );
}

function BringBack({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const bringBack = useBringBack();
  return (
    <Action
      plan={plan}
      label={t("plans.bringBack")}
      title={t("plans.bringBackTitle", { name: plan.name })}
      text={t("plans.bringBackText")}
      done={t("plans.saved")}
      run={() => bringBack.mutateAsync({ planId: plan.id })}
    />
  );
}

/** Only one that no customer has now. The API also refuses one that somebody had before. */
function Remove({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const remove = useRemovePlan();
  if (plan.customerCount > 0) return null;
  return (
    <Action
      plan={plan}
      label={t("plans.delete")}
      title={t("plans.deleteTitle", { name: plan.name })}
      text={t("plans.deleteText")}
      done={t("plans.deleted")}
      destructive
      run={() => remove.mutateAsync({ planId: plan.id })}
    />
  );
}
