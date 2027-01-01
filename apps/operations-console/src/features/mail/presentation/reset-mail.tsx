import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { confirmationSchema, useResetMail } from "../data/mail-queries";
import { ConfirmationFields } from "./confirmation-fields";

/** Forgets the server that was stored here, after saying what that does. */
export function ResetMail() {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="outline"
        className="mt-3"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("mail.reset")}
      </Button>
      {isOpen && (
        <FormDialog
          title={t("mail.resetTitle")}
          description={t("mail.resetText")}
          onClose={close}
        >
          <ResetForm onDone={close} />
        </FormDialog>
      )}
    </>
  );
}

function ResetForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const reset = useResetMail();
  const form = useForm({
    resolver: formResolver(confirmationSchema),
    defaultValues: { password: "", code: "" },
  });
  const save = submitForm(
    form,
    async (confirmation) => {
      await reset.mutateAsync({ data: { confirmation } });
      toast.success(t("mail.resetDone"));
      onDone();
    },
    { CONFIRMATION_FAILED: "password" },
  );
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <ConfirmationFields
        form={form}
        names={{ password: "password", code: "code" }}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("mail.reset")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
