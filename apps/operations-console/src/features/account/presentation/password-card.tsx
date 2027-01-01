import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  changePasswordSchema,
  useChangePassword,
} from "@/features/authentication";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { SettingsCard } from "./settings-card";

/** Changes the password. The super admin's other browsers are logged out by it. */
export function PasswordCard({ email }: { email: string }) {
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
      form.reset();
      toast.success(t("authentication.passwordSaved"));
    },
    { INVALID_PASSWORD: "currentPassword", SAME_PASSWORD: "newPassword" },
  );
  return (
    <SettingsCard
      title={t("account.passwordTitle")}
      description={t("account.passwordText")}
    >
      <form noValidate onSubmit={save} className="grid max-w-sm gap-4">
        <PasswordField
          form={form}
          name="currentPassword"
          kind="current"
          label={t("authentication.currentPassword")}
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
          staysOpen
        />
      </form>
    </SettingsCard>
  );
}
