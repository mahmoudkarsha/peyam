import { PasswordField } from "@peyam/ui/components/auth/password-field";
import { FormFooter } from "@peyam/ui/components/form-footer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@peyam/ui/primitives/dialog";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { passwordSchema } from "../data/account-schemas";

/** Props of {@link PasswordDialog}. */
export interface PasswordDialogProps {
  title: string;
  description: string;
  submitLabel: string;
  onSubmit: (password: string) => Promise<void>;
  onClose: () => void;
}

/** Asks for the password before something about the login changes. */
export function PasswordDialog({
  title,
  description,
  onClose,
  ...form
}: PasswordDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <PasswordForm {...form} />
      </DialogContent>
    </Dialog>
  );
}

function PasswordForm({
  submitLabel,
  onSubmit,
}: Pick<PasswordDialogProps, "submitLabel" | "onSubmit">) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(passwordSchema),
    defaultValues: { password: "" },
  });
  const save = submitForm(form, ({ password }) => onSubmit(password), {
    INVALID_PASSWORD: "password",
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <PasswordField
        form={form}
        name="password"
        kind="current"
        label={t("authentication.password")}
      />
      <FormFooter
        control={form.control}
        submitLabel={submitLabel}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
