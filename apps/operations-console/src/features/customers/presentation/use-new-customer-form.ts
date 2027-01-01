import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useEffect } from "react";
import {
  useController,
  useForm,
  type UseFormReturn,
  useWatch,
} from "react-hook-form";
import type * as z from "zod";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { type Customer, useNewCustomer } from "../data/customer-queries";
import {
  type NewCustomerValues,
  newCustomerSchema,
} from "../data/customer-schemas";
import { slugOf } from "../domain/slug";
import { temporaryPassword } from "@newstarters/talk-ui/security/temporary-password";
import type { NewCustomerFormProps } from "./new-customer-form";

/** The form of a new customer. The password, when one is needed, is made only as it is sent. */
export function useNewCustomerForm(onMade: NewCustomerFormProps["onMade"]) {
  const [language] = useLanguage();
  const make = useNewCustomer();
  const form = useForm({
    resolver: formResolver(newCustomerSchema),
    defaultValues: {
      name: "",
      organizationName: "",
      organizationSlug: "",
      ownerName: "",
      ownerEmail: "",
      ownerLocale: language,
      access: "INVITATION" as NewCustomerValues["access"],
      maxOrganizations: 1,
    },
  });
  const save = submitForm(
    form,
    async (values) => {
      const password =
        values.access === "PASSWORD" ? temporaryPassword() : undefined;
      const customer: Customer = await make.mutateAsync({
        data: {
          ...values,
          ...(password === undefined ? {} : { temporaryPassword: password }),
        },
      });
      // Saved: leaving the page asks nothing any more.
      form.reset(values);
      onMade(
        customer,
        password === undefined
          ? undefined
          : { email: values.ownerEmail, password },
      );
    },
    {
      ACCOUNT_EXISTS: "ownerEmail",
      ORGANIZATION_SLUG_TAKEN: "organizationSlug",
    },
  );
  useSuggestedSlug(form);
  return { form, save };
}

/** Fills the short name from the organization's, until somebody types their own. */
function useSuggestedSlug(
  form: UseFormReturn<z.input<typeof newCustomerSchema>>,
): void {
  const name = useWatch({ control: form.control, name: "organizationName" });
  const { isDirty } = useController({
    control: form.control,
    name: "organizationSlug",
  }).fieldState;
  useEffect(() => {
    if (!isDirty) form.setValue("organizationSlug", slugOf(name));
  }, [form, name, isDirty]);
}
