import { useId, type ReactNode } from "react";
import {
  get,
  useFormState,
  type Control,
  type FieldError as FormError,
  type FieldValues,
  type Path,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "../primitives/field";

/** What connects an input to its label, its hint and its error. */
export interface InputLinks {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
}

/** Props of {@link FormField}. */
export interface FormFieldProps<Values extends FieldValues, Output> {
  /** `form.control`. */
  control: Control<Values, unknown, Output>;
  name: Path<Values>;
  label: string;
  /** What the user has to know before typing, such as "At most 200 characters". */
  hint?: string | undefined;
  /** Draws the input. It passes the links on to it. */
  children: (links: InputLinks) => ReactNode;
}

/** One line of a form: label, input, hint and error, also connected for screen readers. */
export function FormField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  hint,
  children,
}: FormFieldProps<Values, Output>) {
  const { t } = useTranslation();
  const { errors } = useFormState({ control, name });
  const error = get<typeof errors, FormError | undefined>(errors, name);
  const id = useId();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ");

  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({
        id,
        "aria-invalid": error !== undefined,
        "aria-describedby": describedBy === "" ? undefined : describedBy,
      })}
      {hint !== undefined && (
        <FieldDescription id={hintId}>{hint}</FieldDescription>
      )}
      {error !== undefined && (
        <FieldError id={errorId}>
          {t(
            [
              `fieldErrors.${error.message ?? ""}`,
              `errors.${error.message ?? ""}`,
            ],
            { defaultValue: t("fieldErrors.WRONG_FORMAT") },
          )}
        </FieldError>
      )}
    </Field>
  );
}
