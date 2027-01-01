import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { LANGUAGE_CHOICES } from "../domain/language-choices";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useInvite } from "../data/member-queries";
import { type InviteValues, inviteSchema } from "../data/member-schemas";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";

/** Emails a link that the person joins with. */
export function InviteDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("administration.inviteTitle")}
      description={t("administration.inviteText")}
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
    resolver: formResolver(inviteSchema),
    defaultValues: {
      email: "",
      role: "MEMBER" as InviteValues["role"],
      locale: language,
    },
  });
  const save = submitForm(
    form,
    async (data) => {
      await invite.mutateAsync({ data });
      toast.success(t("administration.invited", { email: data.email }));
      onDone();
    },
    {
      MEMBER_EXISTS: "email",
      ACCOUNT_IN_OTHER_CUSTOMER: "email",
    },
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
        name="role"
        label={t("administration.role")}
        choices={{ MEMBER: t("roles.MEMBER"), ADMIN: t("roles.ADMIN") }}
      />
      <ChoiceField
        control={form.control}
        name="locale"
        label={t("administration.emailLanguage")}
        choices={LANGUAGE_CHOICES}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("administration.sendInvitation")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
