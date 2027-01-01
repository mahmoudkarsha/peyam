import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { FormField } from "@newstarters/talk-ui/components/form-field";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { FormDialog } from "@newstarters/talk-ui/components/form-dialog";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";
import { useSuspend, useUnsuspend } from "../data/organization-queries";
import { reasonSchema } from "../data/organization-schemas";

/** Suspends an organization, or lets it in again. */
export function OrganizationAccess({
  organizationId,
  name,
  isSuspended,
}: {
  organizationId: string;
  name: string;
  isSuspended: boolean;
}) {
  const { t } = useTranslation();
  const [isSuspending, setSuspending] = useState(false);
  if (isSuspended)
    return <AllowAgain organizationId={organizationId} name={name} />;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setSuspending(true);
        }}
      >
        {t("organizations.suspend")}
        <span className="sr-only"> {name}</span>
      </Button>
      {isSuspending && (
        <SuspendDialog
          organizationId={organizationId}
          name={name}
          onClose={() => {
            setSuspending(false);
          }}
        />
      )}
    </>
  );
}

function AllowAgain({
  organizationId,
  name,
}: {
  organizationId: string;
  name: string;
}) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const unsuspend = useUnsuspend();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          {t("organizations.allow")}
          <span className="sr-only"> {name}</span>
        </Button>
      }
      title={t("organizations.allowTitle", { name })}
      description={t("organizations.allowText")}
      destructive={false}
      confirmLabel={t("organizations.allow")}
      onConfirm={() =>
        attempt(
          unsuspend.mutateAsync({ organizationId }),
          t("organizations.allowed", { name }),
        )
      }
    />
  );
}

interface SuspendProps {
  organizationId: string;
  name: string;
  onClose: () => void;
}

function SuspendDialog(props: SuspendProps) {
  const { t } = useTranslation();
  return (
    <FormDialog
      title={t("organizations.suspendTitle", { name: props.name })}
      description={t("organizations.suspendText")}
      onClose={props.onClose}
    >
      <SuspendForm {...props} />
    </FormDialog>
  );
}

function SuspendForm({ organizationId, name, onClose }: SuspendProps) {
  const { t } = useTranslation();
  const suspend = useSuspend();
  const form = useForm({
    resolver: formResolver(reasonSchema),
    defaultValues: { reason: "" },
  });
  const save = submitForm(form, async (data) => {
    await suspend.mutateAsync({ organizationId, data });
    toast.success(t("organizations.suspended", { name }));
    onClose();
  });
  return (
    <form noValidate onSubmit={save} className="grid gap-4">
      <FormField
        control={form.control}
        name="reason"
        label={t("organizations.reason")}
        hint={t("organizations.reasonHint")}
      >
        {(links) => <Textarea {...links} {...form.register("reason")} />}
      </FormField>
      <FormFooter
        control={form.control}
        submitLabel={t("organizations.suspend")}
        staysOpen
        leavesFreely
      />
    </form>
  );
}
