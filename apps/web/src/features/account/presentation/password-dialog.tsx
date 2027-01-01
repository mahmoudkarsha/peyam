import { PasswordDialog as AskPassword } from "@newstarters/talk-ui/components/password-dialog";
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
export function PasswordDialog({ onSubmit, ...dialog }: PasswordDialogProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(passwordSchema),
    defaultValues: { password: "" },
  });
  return (
    <AskPassword
      {...dialog}
      passwordLabel={t("authentication.password")}
      form={form}
      onSubmit={submitForm(form, ({ password }) => onSubmit(password), {
        INVALID_PASSWORD: "password",
      })}
    />
  );
}
