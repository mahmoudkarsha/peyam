import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { InfoIcon, TriangleAlertIcon } from "lucide-react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type * as z from "zod";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { SwitchField } from "@/shared/ui/switch-field";
import { type Plan, useChangePlan, useNewPlan } from "../data/plan-queries";
import { planSchema, type PlanValues } from "../data/plan-schema";
import { changesOf, lowers, newPlanOf, valuesOf } from "../data/plan-values";

type Form = UseFormReturn<z.input<typeof planSchema>, unknown, PlanValues>;

/** A new plan, or a change of one: with what it does to the customers who have it. */
export function PlanDialog({
  plan,
  onClose,
}: {
  plan: Plan | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { form, save } = usePlanForm(plan, onClose);
  return (
    <FormDialog
      title={
        plan ? t("plans.editTitle", { name: plan.name }) : t("plans.newTitle")
      }
      onClose={onClose}
    >
      <form noValidate onSubmit={save} className="grid gap-4">
        {plan && <Effect form={form} plan={plan} />}
        <Fields form={form} />
        <FormFooter
          control={form.control}
          submitLabel={t(plan ? "account.save" : "plans.create")}
        />
      </form>
    </FormDialog>
  );
}

function usePlanForm(plan: Plan | undefined, onClose: () => void) {
  const { t } = useTranslation();
  const create = useNewPlan();
  const change = useChangePlan();
  const form = useForm({
    resolver: formResolver(planSchema),
    defaultValues: valuesOf(plan),
  });
  const save = submitForm(
    form,
    async (values) => {
      if (plan)
        await change.mutateAsync({
          planId: plan.id,
          data: changesOf(values, plan),
        });
      else await create.mutateAsync({ data: newPlanOf(values) });
      toast.success(t("plans.saved"));
      onClose();
    },
    { PLAN_NAME_TAKEN: "name" },
  );
  return { form, save };
}

/** Said before anything is changed: who it counts for, and what it takes from them. */
function Effect({ form, plan }: { form: Form; plan: Plan }) {
  const { t } = useTranslation();
  const [members, storage, recording] = useWatch({
    control: form.control,
    name: ["members", "storage", "recording"],
  });
  const less = lowers(
    {
      members: Number.isNaN(members) ? undefined : members,
      storage: Number.isNaN(storage) ? undefined : storage,
      recording,
    },
    plan,
  );
  if (plan.customerCount === 0)
    return <Notice icon={InfoIcon}>{t("plans.nobodyHasIt")}</Notice>;
  const isLower = less.limit || less.recording;
  return (
    <div role="status">
      <Notice
        icon={isLower ? TriangleAlertIcon : InfoIcon}
        tone={isLower ? "warning" : "info"}
      >
        <p>{t("plans.countsAtOnce", { count: plan.customerCount })}</p>
        {less.limit && <p className="mt-1">{t("plans.lowerLimit")}</p>}
        {less.recording && <p className="mt-1">{t("plans.recordingOff")}</p>}
      </Notice>
    </div>
  );
}

function Fields({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <TextField form={form} name="name" label={t("plans.name")} />
      <TextField
        form={form}
        name="description"
        label={t("plans.text")}
        hint={t("plans.textHint")}
      />
      <Price form={form} />
      <Limits form={form} />
      <TextField
        form={form}
        name="trialDays"
        type="number"
        inputMode="numeric"
        label={t("plans.trialDays")}
        hint={t("plans.trialHint")}
      />
      <SwitchField
        control={form.control}
        name="recording"
        label={t("plans.recording")}
        hint={t("plans.recordingHint")}
      />
      <SwitchField
        control={form.control}
        name="isVisible"
        label={t("plans.visible")}
        hint={t("plans.visibleHint")}
      />
    </>
  );
}

/** Shown to people, never charged. */
function Price({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="grid grid-cols-[1fr_6rem] items-start gap-2">
        <TextField
          form={form}
          name="price"
          dir="ltr"
          inputMode="decimal"
          label={t("plans.price")}
          hint={t("plans.priceHint")}
        />
        <TextField
          form={form}
          name="currency"
          dir="ltr"
          maxLength={3}
          label={t("plans.currency")}
        />
      </div>
    </>
  );
}

/** Empty fields have no limit. */
function Limits({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        form={form}
        name="members"
        type="number"
        inputMode="numeric"
        label={t("plans.members")}
        hint={t("plans.emptyIsUnlimited")}
      />
      <TextField
        form={form}
        name="storage"
        type="number"
        inputMode="decimal"
        step="any"
        label={t("plans.storage")}
        hint={t("plans.emptyIsUnlimited")}
      />
    </>
  );
}
