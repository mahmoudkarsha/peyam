import { FormField } from "@newstarters/talk-ui/components/form-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { toMinor } from "@newstarters/talk-ui/format/money";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { useForm, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type * as z from "zod";
import { usePlans } from "@/features/plans";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { useNewPayment } from "../data/payment-queries";
import { newPaymentValues, paymentSchema } from "../data/payment-schema";

/** The customer that a payment is recorded for, with the plan that they have. */
export interface Payer {
  id: string;
  name: string;
  planId: string;
  planName: string;
}

type Form = UseFormReturn<
  z.input<typeof paymentSchema>,
  unknown,
  z.output<typeof paymentSchema>
>;

/** A payment that arrived by hand: it extends the paid time by its months. */
export function RecordPaymentDialog({
  payer,
  onClose,
}: {
  payer: Payer;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { form, save } = usePaymentForm(payer, onClose);
  return (
    <FormDialog
      title={t("payments.recordTitle", { name: payer.name })}
      description={t("payments.recordText")}
      onClose={onClose}
    >
      <form noValidate onSubmit={save} className="grid gap-4">
        <Fields form={form} payer={payer} />
        <FormFooter control={form.control} submitLabel={t("payments.record")} />
      </form>
    </FormDialog>
  );
}

function usePaymentForm(payer: Payer, onClose: () => void) {
  const { t } = useTranslation();
  const format = useFormat();
  const record = useNewPayment();
  const form = useForm({
    resolver: formResolver(paymentSchema),
    defaultValues: newPaymentValues(payer.planId),
  });
  const save = submitForm(form, async (values) => {
    const currency = values.currency.toUpperCase();
    const payment = await record.mutateAsync({
      data: {
        customerId: payer.id,
        planId: values.planId,
        months: values.months,
        amountMinor: toMinor(values.amount, currency) ?? 0,
        currency,
        receivedOn: values.receivedOn,
        ...(values.note ? { note: values.note } : {}),
      },
    });
    toast.success(
      t("payments.recorded", { date: format.date(payment.paidUntil) }),
    );
    onClose();
  });
  return { form, save };
}

function Fields({ form, payer }: { form: Form; payer: Payer }) {
  const { t } = useTranslation();
  const plans = usePlans();
  const choices: Record<string, string> = { [payer.planId]: payer.planName };
  for (const { id, name, retiredAt } of plans.data?.items ?? [])
    if (retiredAt === undefined) choices[id] = name;
  return (
    <>
      <ChoiceField
        control={form.control}
        name="planId"
        label={t("payments.plan")}
        choices={choices}
      />
      <Sum form={form} />
      <TextField
        form={form}
        name="receivedOn"
        type="date"
        label={t("payments.receivedOn")}
      />
      <FormField
        control={form.control}
        name="note"
        label={t("payments.note")}
        hint={t("payments.noteHint")}
      >
        {(links) => (
          <Textarea {...links} maxLength={500} {...form.register("note")} />
        )}
      </FormField>
    </>
  );
}

/** For how many months, and how much. */
function Sum({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        form={form}
        name="months"
        type="number"
        inputMode="numeric"
        label={t("payments.months")}
      />
      <div className="grid grid-cols-[1fr_6rem] items-start gap-2">
        <TextField
          form={form}
          name="amount"
          dir="ltr"
          inputMode="decimal"
          label={t("payments.amount")}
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
