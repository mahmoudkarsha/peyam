import type { ReactNode, SyntheticEvent } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../primitives/dialog";
import { PasswordField } from "./auth/password-field";
import { FormFooter } from "./form-footer";

/** Props of {@link PasswordDialog}. */
export interface PasswordDialogProps<Values extends FieldValues, Output> {
  title: string;
  description: string;
  /** What the password field is called. */
  passwordLabel: string;
  submitLabel: string;
  /** What `useForm` returned. It has a field `password`. */
  form: UseFormReturn<Values, unknown, Output>;
  /** The `onSubmit` of the form: the app checks, sends and shows refusals. */
  onSubmit: (event: SyntheticEvent) => void;
  onClose: () => void;
  /** More fields below the password, such as a code of the second step. */
  children?: ReactNode;
}

/** Asks for the password before something about the login changes. */
export function PasswordDialog<Values extends FieldValues, Output>({
  title,
  description,
  passwordLabel,
  submitLabel,
  form,
  onSubmit,
  onClose,
  children,
}: PasswordDialogProps<Values, Output>) {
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
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <PasswordField
            form={form}
            name={"password" as Path<Values>}
            kind="current"
            label={passwordLabel}
          />
          {children}
          <FormFooter
            control={form.control}
            submitLabel={submitLabel}
            staysOpen
            leavesFreely
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
