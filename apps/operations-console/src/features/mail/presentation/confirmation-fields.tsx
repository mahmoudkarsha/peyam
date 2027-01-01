import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

/** Password and code of the super admin, which the API asks for before the mail server is touched. */
export function ConfirmationFields<Values extends FieldValues, Output>({
  form,
  names,
}: {
  form: UseFormReturn<Values, unknown, Output>;
  names: { password: Path<Values>; code: Path<Values> };
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="grid gap-4 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">{t("mail.confirm")}</legend>
      <PasswordField
        form={form}
        name={names.password}
        kind="current"
        label={t("mail.yourPassword")}
      />
      <TextField
        form={form}
        name={names.code}
        dir="ltr"
        inputMode="numeric"
        autoComplete="one-time-code"
        label={t("mail.code")}
      />
    </fieldset>
  );
}
