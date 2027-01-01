import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { AskingSwitch } from "@/shared/ui/asking-switch";
import { SectionCard } from "@/shared/ui/section-card";
import {
  type Customer,
  type CustomerChanges,
  useChangeCustomer,
} from "../data/customer-queries";
import { limitSchema } from "../data/customer-schemas";

/** Logging in and signing up for one customer, and how many organizations they may have. */
export function SwitchesCard({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  const change = useChangeCustomer();
  const set = (data: CustomerChanges) =>
    change.mutateAsync({ customerId: customer.id, data });
  const { loginEnabled, registrationEnabled } = customer.switches;
  return (
    <SectionCard title={t("customers.switches")}>
      <div className="grid gap-4">
        <AskingSwitch
          label={t("customers.loginEnabled")}
          hint={t("customers.loginHint")}
          offTitle={t("customers.loginOffTitle", { name: customer.name })}
          offText={t("customers.loginOffText")}
          isOn={loginEnabled}
          onChange={(on) => set({ loginEnabled: on })}
        />
        <AskingSwitch
          label={t("customers.registrationEnabled")}
          hint={t("customers.registrationHint")}
          offTitle={t("customers.registrationOffTitle", {
            name: customer.name,
          })}
          offText={t("customers.registrationOffText")}
          isOn={registrationEnabled}
          onChange={(on) => set({ registrationEnabled: on })}
        />
        <LimitForm customer={customer} />
      </div>
    </SectionCard>
  );
}

function LimitForm({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  const change = useChangeCustomer();
  const form = useForm({
    resolver: formResolver(limitSchema),
    defaultValues: { maxOrganizations: customer.maxOrganizations },
  });
  const save = submitForm(
    form,
    async (data) => {
      await change.mutateAsync({ customerId: customer.id, data });
      form.reset(data);
      toast.success(t("customers.saved"));
    },
    { CUSTOMER_LIMIT_BELOW_ORGANIZATIONS: "maxOrganizations" },
  );
  return (
    <form noValidate onSubmit={save} className="grid max-w-xs gap-2">
      <TextField
        form={form}
        name="maxOrganizations"
        type="number"
        inputMode="numeric"
        label={t("customers.maxOrganizations")}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("account.save")}
        staysOpen
      />
    </form>
  );
}
