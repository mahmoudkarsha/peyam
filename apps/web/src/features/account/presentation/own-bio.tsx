import { FormField } from "@newstarters/talk-ui/components/form-field";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { bioSchema } from "../data/account-schemas";
import { useChangeOwnProfile } from "../data/member-profile-actions";

/** A few words about oneself. An empty text removes them. */
export function OwnBio({ bio }: { bio: string }) {
  const { t } = useTranslation();
  const change = useChangeOwnProfile();
  const form = useForm({
    resolver: formResolver(bioSchema),
    defaultValues: { bio },
  });
  const save = submitForm(form, async (values) => {
    const profile = await change.mutateAsync(values);
    form.reset({ bio: profile.bio ?? "" });
    toast.success(t("account.saved"));
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <FormField
        control={form.control}
        name="bio"
        label={t("account.bio")}
        hint={t("account.bioHint")}
      >
        {(links) => (
          <Textarea
            {...links}
            {...form.register("bio")}
            dir="auto"
            rows={3}
            maxLength={280}
          />
        )}
      </FormField>
      <FormFooter
        control={form.control}
        submitLabel={t("account.saveBio")}
        staysOpen
      />
    </form>
  );
}
