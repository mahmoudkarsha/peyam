import { PasswordField } from "@newstarters/talk-ui/components/auth/password-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { invitationSignUpSchema } from "../data/authentication-schemas";
import { useSignUpWithInvitation } from "../data/invitation-queries";
import { withRedirect } from "../domain/next-page";

/** The new account of the invited address. The link itself shows that the address is theirs. */
export function InvitationSignUpForm({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const { t } = useTranslation();
  const [language] = useLanguage();
  const navigate = useNavigate();
  const signUp = useSignUpWithInvitation(token, email);
  const form = useForm({
    resolver: formResolver(invitationSignUpSchema),
    defaultValues: { name: "", password: "" },
  });
  const save = submitForm(form, async (values) => {
    const signedIn = await signUp.mutateAsync({ ...values, locale: language });
    await navigate(signedIn ? "/" : withRedirect("/sign-in", "/"));
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <TextField
        form={form}
        name="name"
        label={t("authentication.name")}
        autoComplete="name"
      />
      <PasswordField
        form={form}
        name="password"
        kind="new"
        label={t("authentication.password")}
        strength={{ email }}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("invitation.createAndJoin")}
        leavesFreely
        isWide
      />
    </form>
  );
}
