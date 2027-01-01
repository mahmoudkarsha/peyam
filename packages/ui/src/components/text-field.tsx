import type { ComponentProps } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { Input } from "../primitives/input";
import { FormField } from "./form-field";

/** Props of {@link TextField}. Everything else that an `<input>` knows is passed on to it. */
export interface TextFieldProps<
  Values extends FieldValues,
  Output,
> extends Omit<ComponentProps<"input">, "form" | "name"> {
  /** What `useForm` returned. */
  form: UseFormReturn<Values, unknown, Output>;
  name: Path<Values>;
  label: string;
  /** What the user has to know before typing, such as "At most 200 characters". */
  hint?: string | undefined;
}

/** One line of a form in which the user types: a text, a number, a date, a password. */
export function TextField<Values extends FieldValues, Output>({
  form: { control, register },
  name,
  label,
  hint,
  ...input
}: TextFieldProps<Values, Output>) {
  const options = input.type === "number" ? { valueAsNumber: true } : {};
  return (
    <FormField control={control} name={name} label={label} hint={hint}>
      {(links) => <Input {...input} {...links} {...register(name, options)} />}
    </FormField>
  );
}
