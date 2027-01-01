import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { FormFooter } from "@newstarters/talk-ui/components/form-footer";
import { TextField } from "@newstarters/talk-ui/components/text-field";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";
import {
  limitSchema,
  type PlatformLimit,
  useSaveLimits,
} from "../data/settings-queries";

/** How many requests one address may send in a minute. */
export function LimitForm({ limit }: { limit: PlatformLimit }) {
  const { t } = useTranslation();
  const format = useFormat();
  const save = useSaveLimits();
  const form = useForm({
    resolver: formResolver(limitSchema),
    values: { addressRequestsPerMinute: limit.value },
  });
  const submit = submitForm(form, async (data) => {
    await save.mutateAsync({ data });
    form.reset(data);
    toast.success(t("settings.saved"));
  });
  return (
    <form noValidate onSubmit={submit} className="grid max-w-sm gap-3">
      <TextField
        form={form}
        name="addressRequestsPerMinute"
        type="number"
        inputMode="numeric"
        min={limit.minimum}
        max={limit.maximum}
        label={t("settings.addressLimit")}
        hint={t("settings.addressLimitHint", {
          min: format.number(limit.minimum),
          max: format.number(limit.maximum),
          standard: format.number(limit.defaultValue),
        })}
      />
      <FormFooter
        control={form.control}
        submitLabel={t("account.save")}
        staysOpen
      />
      {limit.changed && <UseDefault />}
    </form>
  );
}

function UseDefault() {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const save = useSaveLimits();
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="outline" className="justify-self-start">
          {t("settings.useDefault")}
        </Button>
      }
      title={t("settings.useDefaultTitle")}
      description={t("settings.useDefaultText")}
      destructive={false}
      onConfirm={() =>
        attempt(
          save.mutateAsync({ data: { addressRequestsPerMinute: null } }),
          t("settings.saved"),
        )
      }
    />
  );
}
