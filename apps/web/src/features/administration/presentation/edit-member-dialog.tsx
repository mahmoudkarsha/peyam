import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { Role } from "@/features/authentication";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { type Member, useChangeMember } from "../data/member-queries";
import { memberChangesSchema } from "../data/member-schemas";
import { rolesFor } from "../domain/member-rules";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { SwitchField } from "./switch-field";

interface EditProps {
  member: Member;
  caller: Role;
  changesRole: boolean;
  onClose: () => void;
}

/** The handle, the role and the right to make groups. Name and picture belong to the person. */
export function EditMemberDialog(props: EditProps) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("administration.editTitle", { name: props.member.name })}
      onClose={props.onClose}
    >
      <EditForm {...props} />
    </FormDialog>
  );
}

function useEditForm({ member, changesRole, onClose }: EditProps) {
  const { t } = useTranslation();
  const change = useChangeMember();
  const form = useForm({
    resolver: formResolver(memberChangesSchema),
    defaultValues: {
      handle: member.handle ?? "",
      role: member.role,
      createsGroups: member.createsGroups,
    },
  });
  const save = submitForm(
    form,
    async ({ handle, role, createsGroups }) => {
      const data = changesRole
        ? // Owners and admins make groups in any case.
          { handle, role, ...(role === "MEMBER" ? { createsGroups } : {}) }
        : { handle };
      await change.mutateAsync({ userId: member.userId, data });
      toast.success(t("administration.saved", { name: member.name }));
      onClose();
    },
    { MEMBER_HANDLE_TAKEN: "handle" },
  );
  return { form, save };
}

function EditForm(props: EditProps) {
  const { t } = useTranslation();
  const { form, save } = useEditForm(props);
  const role = useWatch({ control: form.control, name: "role" });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <TextField
        form={form}
        name="handle"
        dir="ltr"
        autoComplete="off"
        label={t("administration.handle")}
        hint={t("administration.handleHint")}
      />
      {props.changesRole && (
        <ChoiceField
          control={form.control}
          name="role"
          label={t("administration.role")}
          choices={Object.fromEntries(
            rolesFor(props.caller).map((one) => [one, t(`roles.${one}`)]),
          )}
        />
      )}
      {props.changesRole && role === "MEMBER" && (
        <SwitchField
          control={form.control}
          name="createsGroups"
          label={t("administration.createsGroups")}
        />
      )}
      <FormFooter
        control={form.control}
        submitLabel={t("account.save")}
        staysOpen
      />
    </form>
  );
}
