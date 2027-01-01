import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useTranslation } from "react-i18next";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import type { Customer } from "../data/customer-queries";
import { LANGUAGE_CHOICES } from "../domain/language-choices";
import { useNewCustomerForm } from "./use-new-customer-form";

/** Props of {@link NewCustomerForm}. */
export interface NewCustomerFormProps {
  /** The owner with the password that was made for them, unless they were invited. */
  onMade: (
    customer: Customer,
    owner: { email: string; password: string } | undefined,
  ) => void;
}

/** The customer, their first organization and their owner. */
export function NewCustomerForm({ onMade }: NewCustomerFormProps) {
  const { t } = useTranslation();
  const { form, save } = useNewCustomerForm(onMade);
  return (
    <form noValidate onSubmit={save} className="grid max-w-xl gap-4">
      <TextField form={form} name="name" label={t("customers.name")} />
      <OrganizationFields form={form} />
      <OwnerFields form={form} />
      <ChoiceField
        control={form.control}
        name="access"
        label={t("customers.access")}
        choices={{
          INVITATION: t("customers.byInvitation"),
          PASSWORD: t("customers.byPassword"),
        }}
      />
      <TextField
        form={form}
        name="maxOrganizations"
        type="number"
        inputMode="numeric"
        label={t("customers.maxOrganizations")}
      />
      <FormFooter control={form.control} submitLabel={t("customers.create")} />
    </form>
  );
}

type Form = ReturnType<typeof useNewCustomerForm>["form"];

function OrganizationFields({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        form={form}
        name="organizationName"
        label={t("customers.organizationName")}
      />
      <TextField
        form={form}
        name="organizationSlug"
        dir="ltr"
        autoComplete="off"
        label={t("customers.slug")}
        hint={t("customers.slugHint")}
      />
    </>
  );
}

function OwnerFields({ form }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        form={form}
        name="ownerName"
        autoComplete="off"
        label={t("customers.ownerName")}
      />
      <TextField
        form={form}
        name="ownerEmail"
        type="email"
        dir="ltr"
        autoComplete="off"
        label={t("customers.ownerEmail")}
      />
      <ChoiceField
        control={form.control}
        name="ownerLocale"
        label={t("customers.ownerLanguage")}
        choices={LANGUAGE_CHOICES}
      />
    </>
  );
}
