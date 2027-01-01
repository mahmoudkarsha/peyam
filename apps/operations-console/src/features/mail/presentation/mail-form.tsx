import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { TriangleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MailSettings } from "../data/mail-queries";
import { ConfirmationFields } from "./confirmation-fields";
import { useMailForm } from "./use-mail-form";

/** The server, the proof of who changes it, saving and trying. */
export function MailForm({ current }: { current: MailSettings["current"] }) {
  const { t } = useTranslation();
  const { form, save, test, reason } = useMailForm(current);
  return (
    <form noValidate onSubmit={save} className="grid max-w-md gap-4">
      <ServerFields form={form} />
      <ConfirmationFields form={form} names={CONFIRMATION} />
      {reason !== undefined && (
        <div role="alert">
          <Notice icon={TriangleAlertIcon} tone="danger">
            {t(`mail.reason.${reason}`)}
          </Notice>
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        className="justify-self-start"
        disabled={form.formState.isSubmitting}
        onClick={test}
      >
        {t("mail.test")}
      </Button>
      <FormFooter
        control={form.control}
        submitLabel={t("account.save")}
        staysOpen
      />
    </form>
  );
}

const CONFIRMATION = {
  password: "confirmation.password",
  code: "confirmation.code",
} as const;

function ServerFields({
  form,
}: {
  form: ReturnType<typeof useMailForm>["form"];
}) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        form={form}
        name="host"
        dir="ltr"
        autoComplete="off"
        label={t("mail.host")}
      />
      <TextField
        form={form}
        name="port"
        type="number"
        inputMode="numeric"
        label={t("mail.port")}
      />
      <TextField
        form={form}
        name="username"
        dir="ltr"
        autoComplete="off"
        label={t("mail.username")}
        hint={t("mail.usernameHint")}
      />
      <PasswordField
        form={form}
        name="password"
        kind="new"
        label={t("mail.password")}
      />
      <p className="text-sm text-muted-foreground">{t("mail.passwordHint")}</p>
      <TextField
        form={form}
        name="sender"
        dir="ltr"
        autoComplete="off"
        label={t("mail.sender")}
        hint={t("mail.senderHint")}
      />
    </>
  );
}
