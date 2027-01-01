import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useChangeMe } from "@/features/authentication";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { nameSchema } from "../data/account-schemas";
import { SettingsCard } from "./settings-card";

/** The user's name, which others see, and the address that they log in with. */
export function ProfileCard({ name, email }: { name: string; email: string }) {
  const { t } = useTranslation();
  const change = useChangeMe();
  const form = useForm({
    resolver: formResolver(nameSchema),
    defaultValues: { name },
  });
  const save = submitForm(form, async (values) => {
    const { user } = await change.mutateAsync(values);
    form.reset({ name: user.name });
    toast.success(t("account.saved"));
  });
  return (
    <SettingsCard title={t("account.profileTitle")}>
      <form noValidate onSubmit={save} className="grid gap-4">
        <TextField
          form={form}
          name="name"
          label={t("account.name")}
          hint={t("account.nameHint")}
          autoComplete="name"
        />
        <div className="grid gap-1">
          <p className="font-medium">{t("authentication.email")}</p>
          <p className="break-all text-muted-foreground">
            <bdi>{email}</bdi>
          </p>
        </div>
        <FormFooter
          control={form.control}
          submitLabel={t("account.save")}
          staysOpen
        />
      </form>
    </SettingsCard>
  );
}
