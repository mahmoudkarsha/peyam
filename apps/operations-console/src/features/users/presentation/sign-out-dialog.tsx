import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { FormField } from "@newstarters/talk-ui/components/form-field";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { type PlatformUser, useSignOutUser } from "../data/user-queries";
import { signOutSchema } from "../data/user-schemas";

interface SignOutProps {
  user: PlatformUser;
  onClose: () => void;
}

/** Ends every login of an account, after saying what that does. */
export function SignOutDialog({ user, onClose }: SignOutProps) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("users.signOutTitle", { email: user.email })}
      description={t("users.signOutText")}
      onClose={onClose}
    >
      <SignOutForm user={user} onClose={onClose} />
    </FormDialog>
  );
}

function SignOutForm({ user, onClose }: SignOutProps) {
  const { t } = useTranslation();
  const signOut = useSignOutUser();
  const form = useForm({
    resolver: formResolver(signOutSchema),
    defaultValues: { reason: "" },
  });
  const save = submitForm(form, async (data) => {
    await signOut.mutateAsync({ userId: user.id, data });
    toast.success(t("users.signedOut", { email: user.email }));
    onClose();
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <FormField
        control={form.control}
        name="reason"
        label={t("users.reason")}
        hint={t("users.reasonRequired")}
      >
        {(links) => <Textarea {...links} {...form.register("reason")} />}
      </FormField>
      <FormFooter
        control={form.control}
        submitLabel={t("users.signOut")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
