import { useFormState, type Control, type FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FieldError } from "../primitives/field";
import { Button } from "../primitives/button";
import { LeaveWarning } from "./leave-warning";

/** Props of {@link FormFooter}. */
export interface FormFooterProps<Values extends FieldValues, Output> {
  /** `form.control`. */
  control: Control<Values, unknown, Output>;
  /** What the button does: "Create order", not "Submit". */
  submitLabel: string;
  /** The form is still there after saving, such as settings. Without it, the button stays locked until the next page opens. */
  staysOpen?: boolean;
  /** Nobody minds losing what is typed here, such as in a login. Then the user leaves without a question. */
  leavesFreely?: boolean;
  /** The button is as wide as the form, as in the login. */
  isWide?: boolean;
}

/** The end of every form: the error that belongs to no field, and the button. Warns before unsaved changes are lost. */
export function FormFooter<Values extends FieldValues, Output>({
  control,
  submitLabel,
  staysOpen = false,
  leavesFreely = false,
  isWide = false,
}: FormFooterProps<Values, Output>) {
  const { t } = useTranslation();
  const { errors, isDirty, isSubmitting, isSubmitSuccessful } = useFormState({
    control,
  });
  // Also after saving: until the next page is there, a second click would save twice.
  const isLocked = isSubmitting || (isSubmitSuccessful && !staysOpen);
  const code = errors.root?.["api"]?.message;

  return (
    <>
      {code !== undefined && (
        <FieldError>
          {t(`errors.${code}`, { defaultValue: t("errors.INTERNAL_ERROR") })}
        </FieldError>
      )}
      <Button
        type="submit"
        size={isWide ? "lg" : "default"}
        className={isWide ? "w-full" : "justify-self-start"}
        disabled={isLocked}
      >
        {isLocked ? t("form.saving") : submitLabel}
      </Button>
      <LeaveWarning when={isDirty && !isLocked && !leavesFreely} />
    </>
  );
}
