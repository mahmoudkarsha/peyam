import { Label } from "@newstarters/talk-ui/primitives/label";
import { Switch } from "@newstarters/talk-ui/primitives/switch";
import { useId } from "react";
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";

/** A yes or no in a form, with a line that says what it does. */
export function SwitchField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  hint,
  disabled = false,
}: {
  control: Control<Values, unknown, Output>;
  name: Path<Values>;
  label: string;
  hint?: string | undefined;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <Label htmlFor={id}>{label}</Label>
        {hint !== undefined && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Switch
            id={id}
            ref={field.ref}
            aria-describedby={hint === undefined ? undefined : `${id}-hint`}
            disabled={disabled}
            checked={field.value}
            onCheckedChange={(checked) => {
              field.onChange(checked);
            }}
          />
        )}
      />
    </div>
  );
}
