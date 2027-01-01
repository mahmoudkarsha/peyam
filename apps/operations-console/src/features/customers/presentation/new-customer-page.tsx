import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { TemporaryPasswordDialog } from "@newstarters/talk-ui/components/temporary-password-dialog";
import { NewCustomerForm } from "./new-customer-form";

/** `/customers/new`: a customer with their first organization and owner. */
export function NewCustomerPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The password of the new owner, shown once before the page of the customer opens.
  const [made, setMade] = useState<{
    id: string;
    email: string;
    password: string;
  }>();
  const open = (id: string) => void navigate(`/customers/${id}`);
  return (
    <>
      <PageHeader title={t("customers.new")} />
      <NewCustomerForm
        onMade={({ id, name }, owner) => {
          toast.success(t("customers.made", { name }));
          if (owner === undefined) open(id);
          else setMade({ id, ...owner });
        }}
      />
      {made && (
        <TemporaryPasswordDialog
          email={made.email}
          password={made.password}
          onClose={() => {
            open(made.id);
          }}
        />
      )}
    </>
  );
}
