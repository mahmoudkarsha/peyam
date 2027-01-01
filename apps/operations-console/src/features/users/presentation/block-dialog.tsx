import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { FormField } from "@newstarters/talk-ui/components/form-field";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { type PlatformUser, useBlock } from "../data/user-queries";
import { blockSchema } from "../data/user-schemas";

interface BlockProps {
  user: PlatformUser;
  onClose: () => void;
}

/** Blocks an account, after saying what that does. */
export function BlockDialog({ user, onClose }: BlockProps) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("users.blockTitle", { email: user.email })}
      description={t("users.blockText")}
      onClose={onClose}
    >
      <BlockForm user={user} onClose={onClose} />
    </FormDialog>
  );
}

function BlockForm({ user, onClose }: BlockProps) {
  const { t } = useTranslation();
  const block = useBlock();
  const form = useForm({ resolver: formResolver(blockSchema) });
  const save = submitForm(form, async ({ reason, days }) => {
    await block.mutateAsync({
      userId: user.id,
      data: {
        ...(reason === undefined ? {} : { reason }),
        ...(days === undefined ? {} : { expiresInSeconds: days * 86_400 }),
      },
    });
    toast.success(t("users.wasBlocked", { email: user.email }));
    onClose();
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <FormField
        control={form.control}
        name="reason"
        label={t("users.reason")}
        hint={t("users.reasonOptional")}
      >
        {(links) => <Textarea {...links} {...form.register("reason")} />}
      </FormField>
      <TextField
        form={form}
        name="days"
        type="number"
        inputMode="numeric"
        label={t("users.days")}
        hint={t("users.daysHint")}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("users.block")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
