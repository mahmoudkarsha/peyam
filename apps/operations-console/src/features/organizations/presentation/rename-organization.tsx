import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { useRename } from "../data/organization-queries";
import { nameSchema } from "../data/organization-schemas";

interface RenameProps {
  organizationId: string;
  name: string;
}

/** Gives an organization another name. */
export function RenameOrganization(props: RenameProps) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("organizations.rename")}
        <span className="sr-only"> {props.name}</span>
      </Button>
      {isOpen && (
        <FormDialog
          title={t("organizations.renameTitle", { name: props.name })}
          description={t("organizations.renameText")}
          onClose={close}
        >
          <RenameForm {...props} onClose={close} />
        </FormDialog>
      )}
    </>
  );
}

function RenameForm({
  organizationId,
  name,
  onClose,
}: RenameProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const rename = useRename();
  const form = useForm({
    resolver: formResolver(nameSchema),
    defaultValues: { name },
  });
  const save = submitForm(form, async (data) => {
    await rename.mutateAsync({ organizationId, data });
    toast.success(t("organizations.renamed", { name: data.name }));
    onClose();
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <TextField form={form} name="name" label={t("organizations.newName")} />
      <FormFooter
        control={form.control}
        submitLabel={t("organizations.rename")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
