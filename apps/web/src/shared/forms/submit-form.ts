import type { SyntheticEvent } from "react";
import {
  get,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from "react-hook-form";
import { ApiError } from "@/shared/http";

/** Business errors that belong to one field, such as `{ EMAIL_ALREADY_USED: "email" }`. */
export type FieldOfCode<Values extends FieldValues> = Partial<
  Record<string, Path<Values>>
>;

/**
 * Makes the `onSubmit` of a `<form>`: checks the inputs, saves them, and shows why when the API refuses.
 *
 * @param save - Sends the checked values. The form stays locked until it is done.
 */
export function submitForm<Values extends FieldValues, Output>(
  form: UseFormReturn<Values, unknown, Output>,
  save: (values: Output) => Promise<void>,
  fieldOfCode: FieldOfCode<Values> = {},
): (event: SyntheticEvent) => void {
  const submit = form.handleSubmit(async (values) => {
    try {
      await save(values);
    } catch (error) {
      if (error instanceof ApiError) {
        showApiError(form, error, fieldOfCode);
        return;
      }
      // A mistake in our own code: tell the user, and let the error reporting see it.
      form.setError("root.api", { type: "api", message: "INTERNAL_ERROR" });
      throw error;
    }
  });
  return (event) => void submit(event);
}

/** Shows the error on the fields it names, and above the button for the rest. */
function showApiError<Values extends FieldValues, Output>(
  form: UseFormReturn<Values, unknown, Output>,
  { code, errors }: ApiError,
  fieldOfCode: FieldOfCode<Values>,
): void {
  const field = fieldOfCode[code];
  const all = [
    ...errors.map((entry) => ({
      path: formPath(entry.field),
      code: entry.code,
    })),
    ...(field === undefined ? [] : [{ path: field, code }]),
  ];
  const inForm = all.filter(({ path }) => hasField(form, path));

  inForm.forEach((entry, index) => {
    form.setError(
      entry.path as Path<Values>,
      { type: "api", message: entry.code },
      { shouldFocus: index === 0 },
    );
  });
  // Something is wrong that the user can't see in a field, so it has to be said elsewhere.
  if (inForm.length === 0 || inForm.length < all.length) {
    form.setError("root.api", { type: "api", message: code });
  }
}

/** The API writes `items[0].quantity`, React Hook Form `items.0.quantity`. */
function formPath(field: string): string {
  return field.replaceAll(/\[(\d+)\]/g, ".$1");
}

/** Every field has a default value (REACT-FORM-01c), so a path without a value isn't in the form. */
function hasField<Values extends FieldValues, Output>(
  form: UseFormReturn<Values, unknown, Output>,
  path: string,
): boolean {
  return get(form.getValues(), path) !== undefined;
}
