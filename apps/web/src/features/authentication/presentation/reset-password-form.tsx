import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { codeOf } from "@/shared/errors/error-code";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useSetPassword } from "../data/authentication-queries";
import { newPasswordSchema } from "../data/authentication-schemas";
import { withRedirect } from "../domain/next-page";

/** Props of {@link ResetPasswordForm}. */
export interface ResetPasswordFormProps {
  /** From the link in the email. It works once. */
  token: string;
  /** Where the login afterwards leads to. */
  next: string;
  /** The API doesn't take the token any more. */
  onRefused: () => void;
}

/** The new password, typed twice. */
export function ResetPasswordForm(props: ResetPasswordFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: formResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const save = useSaveNewPassword(props);

  return (
    <form noValidate onSubmit={submitForm(form, save)} className="grid gap-4">
      <PasswordField
        form={form}
        name="password"
        kind="new"
        label={t("authentication.newPassword")}
        strength={{}}
      />
      <PasswordField
        form={form}
        name="confirm"
        kind="new"
        label={t("authentication.confirmPassword")}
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

function useSaveNewPassword({
  token,
  next,
  onRefused,
}: ResetPasswordFormProps) {
  const { t } = useTranslation();
  const setPassword = useSetPassword();
  const navigate = useNavigate();
  return async ({ password }: { password: string }) => {
    try {
      await setPassword.mutateAsync({ token, newPassword: password });
    } catch (error) {
      if (codeOf(error) !== "INVALID_TOKEN") throw error;
      onRefused();
      return;
    }
    toast.success(t("authentication.passwordSaved"));
    await navigate(withRedirect("/sign-in", next));
  };
}
