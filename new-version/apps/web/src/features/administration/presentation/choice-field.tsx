import { FormField } from "@peyam/ui/components/form-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@peyam/ui/primitives/select";
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";

/** One of a few values in a form. */
export function ChoiceField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  choices,
}: {
  control: Control<Values, unknown, Output>;
  name: Path<Values>;
  label: string;
  /** The value and what it is called. */
  choices: Readonly<Record<string, string>>;
}) {
  return (
    <FormField control={control} name={name} label={label}>
      {(links) => (
        <Controller
          control={control}
          name={name}
          render={({ field }) => (
            <Select
              items={choices}
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
              }}
            >
              <SelectTrigger {...links} className="w-full" ref={field.ref}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(choices).map(([value, text]) => (
                  <SelectItem key={value} value={value}>
                    {text}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      )}
    </FormField>
  );
}
