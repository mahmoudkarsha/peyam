import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useForgotPassword } from "../data/authentication-queries";
import { forgotPasswordSchema } from "../data/authentication-schemas";
import { AuthLink } from "./auth-link";

/** `/forgot-password`: asks for a link. The answer is the same for an address without an account. */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [sentTo, setSentTo] = useState<string>();
  const footer = (
    <AuthLink to="/sign-in">{t("authentication.backToSignIn")}</AuthLink>
  );

  if (sentTo !== undefined) {
    return (
      <AuthCard title={t("authentication.sentTitle")} footer={footer}>
        <p role="status">{t("authentication.sentText", { email: sentTo })}</p>
      </AuthCard>
    );
  }
  return (
    <AuthCard
      title={t("authentication.forgotTitle")}
      description={t("authentication.forgotText")}
      footer={footer}
    >
      <ForgotPasswordForm onSent={setSentTo} />
    </AuthCard>
  );
}

function ForgotPasswordForm({ onSent }: { onSent: (email: string) => void }) {
  const { t } = useTranslation();
  const forgot = useForgotPassword();
  const form = useForm({
    resolver: formResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const save = async (values: { email: string }) => {
    await forgot.mutateAsync(values);
    onSent(values.email);
  };
  return (
    <form noValidate onSubmit={submitForm(form, save)} className="grid gap-4">
      <TextField
        form={form}
        name="email"
        type="email"
        dir="ltr"
        label={t("authentication.email")}
        autoComplete="email"
      />
      <FormFooter
        control={form.control}
        submitLabel={t("authentication.sendLink")}
        leavesFreely
        isWide
      />
    </form>
  );
}
