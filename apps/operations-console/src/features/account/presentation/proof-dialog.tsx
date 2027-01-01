import { PasswordDialog } from "@newstarters/talk-ui/components/password-dialog";
import { TextField } from "@newstarters/talk-ui/components/text-field";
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
  needsCode,
  onSubmit,
  ...dialog
}: ProofDialogProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver<Proof, Proof>(
      needsCode ? proofSchema : passwordSchema,
    ),
    defaultValues: { password: "", code: "" },
  });
  return (
    <PasswordDialog
      {...dialog}
      passwordLabel={t("authentication.password")}
      form={form}
      onSubmit={submitForm(
        form,
        ({ password, code = "" }) => onSubmit({ password, code }),
        { INVALID_PASSWORD: "password" },
      )}
    >
      {needsCode && (
        <TextField
          form={form}
          name="code"
          dir="ltr"
          label={t("twoFactor.codeOrRecovery")}
          autoComplete="one-time-code"
        />
      )}
    </PasswordDialog>
  );
}

interface Proof {
  password: string;
  code?: string;
}
