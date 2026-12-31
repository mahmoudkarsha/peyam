import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";
import {
  type FieldValues,
  type Path,
  type UseFormReturn,
  useWatch,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../../primitives/input-group";
import { FormField } from "../form-field";
import { PasswordStrengthMeter } from "./password-strength-meter";

/** Props of {@link PasswordField}. */
export interface PasswordFieldProps<Values extends FieldValues, Output> {
  /** What `useForm` returned. */
  form: UseFormReturn<Values, unknown, Output>;
  name: Path<Values>;
  label: string;
  /** `current` lets a password manager fill it in, `new` lets it suggest one. */
  kind: "current" | "new";
  /** Shows how good a new password is. The email address, which it mustn't be, is optional. */
  strength?: { email?: string | undefined };
}

/** A password in a form, with a button that shows what was typed. */
export function PasswordField<Values extends FieldValues, Output>({
  form,
  name,
  label,
  kind,
  strength,
}: PasswordFieldProps<Values, Output>) {
  const { t } = useTranslation();
  const [isShown, setShown] = useState(false);
  const password = useWatch({ control: form.control, name });
  return (
    <div className="grid gap-2">
      <FormField control={form.control} name={name} label={label}>
        {(links) => (
          <InputGroup>
            <InputGroupInput
              type={isShown ? "text" : "password"}
              autoComplete={`${kind}-password`}
              {...links}
              {...form.register(name)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label={t(isShown ? "password.hide" : "password.show")}
                onClick={() => {
                  setShown(!isShown);
                }}
              >
                {isShown ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        )}
      </FormField>
      {strength && (
        <PasswordStrengthMeter password={password} email={strength.email} />
      )}
    </div>
  );
}
