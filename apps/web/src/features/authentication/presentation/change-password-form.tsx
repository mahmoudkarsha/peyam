import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useChangePassword } from "../data/authentication-queries";
import { changePasswordSchema } from "../data/authentication-schemas";

/** Props of {@link ChangePasswordForm}. */
export interface ChangePasswordFormProps {
  /** What the password is called that is there now: a temporary one, or the user's own. */
  currentLabel: string;
  /** The new password mustn't be the same. */
  email?: string;
  onSaved?: () => void;
}

/** The password that is there, and the one that replaces it. */
export function ChangePasswordForm({
  currentLabel,
  email,
  onSaved,
}: ChangePasswordFormProps) {
  const { t } = useTranslation();
  const change = useChangePassword();
  const form = useForm({
    resolver: formResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const save = submitForm(
    form,
    async (values) => {
      await change.mutateAsync(values);
      onSaved?.();
    },
    { INVALID_PASSWORD: "currentPassword", SAME_PASSWORD: "newPassword" },
  );
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <PasswordField
        form={form}
        name="currentPassword"
        kind="current"
        label={currentLabel}
      />
      <PasswordField
        form={form}
        name="newPassword"
        kind="new"
        label={t("authentication.newPassword")}
        strength={{ email }}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("authentication.savePassword")}
        leavesFreely
        isWide
      />
    </form>
  );
}
