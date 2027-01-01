import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { invitationSchema, useInvite } from "../data/invitation-queries";

// Each language by its own name, whatever the console speaks.
const LANGUAGE_CHOICES = {
  ku: "Kurmancî",
  ar: "العربية",
  tr: "Türkçe",
  en: "English",
};

/** Emails somebody a link to make an account. */
export function InviteDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("invitations.inviteTitle")}
      description={t("invitations.inviteText")}
      onClose={onClose}
    >
      <InviteForm onDone={onClose} />
    </FormDialog>
  );
}

function useInviteForm(onDone: () => void) {
  const { t } = useTranslation();
  const [language] = useLanguage();
  const invite = useInvite();
  const form = useForm({
    resolver: formResolver(invitationSchema),
    defaultValues: {
      email: "",
      locale: language,
      expiresInDays: 7,
    },
  });
  const save = submitForm(
    form,
    async (data) => {
      await invite.mutateAsync({ data });
      toast.success(t("invitations.sent", { email: data.email }));
      onDone();
    },
    { ACCOUNT_EXISTS: "email" },
  );
  return { form, save };
}

function InviteForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { form, save } = useInviteForm(onDone);
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <TextField
        form={form}
        name="email"
        type="email"
        dir="ltr"
        autoComplete="off"
        label={t("authentication.email")}
      />
      <ChoiceField
        control={form.control}
        name="locale"
        label={t("invitations.language")}
        choices={LANGUAGE_CHOICES}
      />
      <TextField
        form={form}
        name="expiresInDays"
        type="number"
        inputMode="numeric"
        label={t("invitations.days")}
        hint={t("invitations.daysHint")}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("invitations.send")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
