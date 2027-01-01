import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { Role } from "@/features/authentication";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useAddMember } from "../data/member-queries";
import { newMemberSchema } from "../data/member-schemas";
import { type MemberRole, rolesFor } from "../domain/member-rules";
import { temporaryPassword } from "@newstarters/talk-ui/security/temporary-password";
import { ChoiceField } from "@newstarters/talk-ui/components/choice-field";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { SwitchField } from "./switch-field";

/** For somebody who gets no email: the account is made here, with a password that works once. */
export function AddMemberDialog({
  caller,
  onClose,
  onAdded,
}: {
  caller: Role;
  onClose: () => void;
  /** The password is given to the page, which shows it once. */
  onAdded: (added: { email: string; password: string }) => void;
}) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("administration.addTitle")}
      description={t("administration.addText")}
      onClose={onClose}
    >
      <NewMemberForm caller={caller} onAdded={onAdded} />
    </FormDialog>
  );
}

function useNewMemberForm(
  onAdded: (added: { email: string; password: string }) => void,
) {
  const add = useAddMember();
  const form = useForm({
    resolver: formResolver(newMemberSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "MEMBER" as MemberRole,
      handle: "",
      createsGroups: false,
    },
  });
  const save = submitForm(
    form,
    async (values) => {
      const password = temporaryPassword();
      await add.mutateAsync({
        data: { ...values, temporaryPassword: password },
      });
      onAdded({ email: values.email, password });
    },
    {
      ACCOUNT_EXISTS: "email",
      MEMBER_EXISTS: "email",
      ACCOUNT_IN_OTHER_CUSTOMER: "email",
      MEMBER_HANDLE_TAKEN: "handle",
    },
  );
  return { form, save };
}

function NewMemberForm({
  caller,
  onAdded,
}: {
  caller: Role;
  onAdded: (added: { email: string; password: string }) => void;
}) {
  const { t } = useTranslation();
  const { form, save } = useNewMemberForm(onAdded);
  const role = useWatch({ control: form.control, name: "role" });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <PersonFields form={form} />
      <ChoiceField
        control={form.control}
        name="role"
        label={t("administration.role")}
        choices={Object.fromEntries(
          rolesFor(caller).map((one) => [one, t(`roles.${one}`)]),
        )}
      />
      {role === "MEMBER" && (
        <SwitchField
          control={form.control}
          name="createsGroups"
          label={t("administration.createsGroups")}
        />
      )}
      <FormFooter
        control={form.control}
        submitLabel={t("administration.addWithPassword")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}

function PersonFields({
  form,
}: {
  form: ReturnType<typeof useNewMemberForm>["form"];
}) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        form={form}
        name="name"
        label={t("account.name")}
        autoComplete="off"
      />
      <TextField
        form={form}
        name="email"
        type="email"
        dir="ltr"
        autoComplete="off"
        label={t("authentication.email")}
      />
      <TextField
        form={form}
        name="handle"
        dir="ltr"
        autoComplete="off"
        label={t("administration.handle")}
        hint={t("administration.handleOptional")}
      />
    </>
  );
}
