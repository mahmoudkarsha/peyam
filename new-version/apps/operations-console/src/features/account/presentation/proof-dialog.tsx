import { PasswordField } from "@peyam/ui/components/auth/password-field";
import { FormFooter } from "@peyam/ui/components/form-footer";
import { TextField } from "@peyam/ui/components/text-field";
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
import { passwordSchema, proofSchema } from "../data/account-schemas";
import type { TwoFactorProof } from "../data/two-factor-queries";

/** Props of {@link ProofDialog}. */
export interface ProofDialogProps {
  title: string;
  description: string;
  submitLabel: string;
  /** Also asks for a code of the second step, or a recovery code. */
  needsCode: boolean;
  /** The code is empty when none is asked for. */
  onSubmit: (proof: TwoFactorProof) => Promise<void>;
  onClose: () => void;
}

/** Asks who it is before something about the login changes. */
export function ProofDialog({
  title,
  description,
  onClose,
  ...form
}: ProofDialogProps) {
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
        <ProofForm {...form} />
      </DialogContent>
    </Dialog>
  );
}

interface Proof {
  password: string;
  code?: string;
}

function ProofForm({
  submitLabel,
  needsCode,
  onSubmit,
}: Pick<ProofDialogProps, "submitLabel" | "needsCode" | "onSubmit">) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver<Proof, Proof>(
      needsCode ? proofSchema : passwordSchema,
    ),
    defaultValues: { password: "", code: "" },
  });
  const save = submitForm(
    form,
    ({ password, code = "" }) => onSubmit({ password, code }),
    { INVALID_PASSWORD: "password" },
  );
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <PasswordField
        form={form}
        name="password"
        kind="current"
        label={t("authentication.password")}
      />
      {needsCode && (
        <TextField
          form={form}
          name="code"
          dir="ltr"
          label={t("twoFactor.codeOrRecovery")}
          autoComplete="one-time-code"
        />
      )}
      <FormFooter
        control={form.control}
        submitLabel={submitLabel}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
