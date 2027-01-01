import { FormField } from "@newstarters/talk-ui/components/form-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { InfoIcon } from "lucide-react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type * as z from "zod";
import { usePlans } from "@/features/plans";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { SwitchField } from "@/shared/ui/switch-field";
import {
  type CustomerSubscription,
  useChangeSubscription,
} from "../data/subscription-queries";
import { subscriptionSchema } from "../data/subscription-schema";
import {
  subscriptionChanges,
  subscriptionValues,
  type SubscriptionValues,
} from "../data/changes";

type Form = UseFormReturn<
  z.input<typeof subscriptionSchema>,
  unknown,
  SubscriptionValues
>;

/** Another plan, another day, cancelled or not, and limits for this customer only. */
export function ChangeSubscriptionDialog({
  subscription,
  onClose,
}: {
  subscription: CustomerSubscription;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { form, save } = useSubscriptionForm(subscription, onClose);
  return (
    <FormDialog
      title={t("subscriptions.changeTitle", {
        name: subscription.customer.name,
      })}
      onClose={onClose}
    >
      <form noValidate onSubmit={save} className="grid gap-4">
        <Notice icon={InfoIcon}>{t("subscriptions.changeText")}</Notice>
        <PlanField form={form} subscription={subscription} />
        <TextField
          form={form}
          name="paidUntil"
          type="date"
          label={t("subscriptions.paidUntilLabel")}
          hint={t("subscriptions.paidUntilHint")}
        />
        <SwitchField
          control={form.control}
          name="isCancelled"
          label={t("subscriptions.isCancelled")}
          hint={t("subscriptions.isCancelledHint")}
        />
        <LimitFields form={form} />
        <FormField
          control={form.control}
          name="note"
          label={t("subscriptions.note")}
          hint={t("subscriptions.noteHint")}
        >
          {(links) => (
            <Textarea {...links} maxLength={500} {...form.register("note")} />
          )}
        </FormField>
        <FormFooter control={form.control} submitLabel={t("account.save")} />
      </form>
    </FormDialog>
  );
}

function useSubscriptionForm(
  subscription: CustomerSubscription,
  onClose: () => void,
) {
  const { t } = useTranslation();
  const change = useChangeSubscription();
  const form = useForm({
    resolver: formResolver(subscriptionSchema),
    defaultValues: subscriptionValues(subscription),
  });
  const save = submitForm(form, async (values) => {
    const data = subscriptionChanges(values, subscription);
    if (data) {
      await change.mutateAsync({
        customerId: subscription.customer.id,
        data,
      });
      toast.success(t("subscriptions.saved"));
    }
    onClose();
  });
  return { form, save };
}

function PlanField({
  form,
  subscription: { plan, nextPlan },
}: {
  form: Form;
  subscription: CustomerSubscription;
}) {
  const { t } = useTranslation();
  const plans = usePlans();
  // A retired plan can't be chosen, unless the customer has it.
  const usable = (plans.data?.items ?? []).filter(
    ({ id, retiredAt }) =>
      retiredAt === undefined || id === plan.id || id === nextPlan?.id,
  );
  const choices = Object.fromEntries(
    [plan, ...(nextPlan ? [nextPlan] : []), ...usable].map(({ id, name }) => [
      id,
      name,
    ]),
  );
  return (
    <ChoiceField
      control={form.control}
      name="planId"
      label={t("subscriptions.plan")}
      choices={choices}
    />
  );
}

function LimitFields({ form }: { form: Form }) {
  const { t } = useTranslation();
  const [membersChoice, storageChoice] = useWatch({
    control: form.control,
    name: ["membersChoice", "storageChoice"],
  });
  const choices = {
    PLAN: t("subscriptions.asPlan"),
    OWN: t("subscriptions.ownNumber"),
    UNLIMITED: t("plans.unlimited"),
  };
  return (
    <>
      <ChoiceField
        control={form.control}
        name="membersChoice"
        label={t("subscriptions.membersLimit")}
        choices={choices}
      />
      {membersChoice === "OWN" && (
        <TextField
          form={form}
          name="members"
          type="number"
          inputMode="numeric"
          label={t("plans.members")}
        />
      )}
      <ChoiceField
        control={form.control}
        name="storageChoice"
        label={t("subscriptions.storageLimit")}
        choices={choices}
      />
      {storageChoice === "OWN" && (
        <TextField
          form={form}
          name="storage"
          type="number"
          inputMode="decimal"
          step="any"
          label={t("plans.storage")}
        />
      )}
      <RecordingField form={form} />
    </>
  );
}

function RecordingField({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <ChoiceField
      control={form.control}
      name="recordingChoice"
      label={t("plans.recording")}
      choices={{
        PLAN: t("subscriptions.asPlan"),
        ON: t("plans.included"),
        OFF: t("plans.notIncluded"),
      }}
    />
  );
}
