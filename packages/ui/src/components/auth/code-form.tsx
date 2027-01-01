import { useId, useState } from "react";
import { Button } from "../../primitives/button";
import { FieldError } from "../../primitives/field";
import { CODE_LENGTH } from "./code.ts";
import { CodeInput } from "./code-input";

/** Props of {@link CodeForm}. */
export interface CodeFormProps {
  /** What the boxes ask for. */
  label: string;
  submitLabel: string;
  /** The code is being checked. */
  isBusy: boolean;
  /** Why the last code wasn't taken. */
  error?: string | undefined;
  /** All digits are there: by typing the last one, or with the button. */
  onCode: (code: string) => void;
}

/** Asks for the six digits of an authenticator app, and sends them with the last one. */
export function CodeForm({
  label,
  submitLabel,
  isBusy,
  error,
  onCode,
}: CodeFormProps) {
  const [code, setCode] = useState("");
  const errorId = useId();
  // A new digit after a refusal: the error is about the code before.
  const [refused, setRefused] = useState("");
  const isRefused = error !== undefined && code === refused;
  const send = (next: string) => {
    setRefused(next);
    onCode(next);
  };
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.length === CODE_LENGTH) send(code);
      }}
    >
      <CodeInput
        value={code}
        onChange={setCode}
        onComplete={send}
        label={label}
        errorId={isRefused ? errorId : undefined}
        isInvalid={isRefused}
      />
      {isRefused && <FieldError id={errorId}>{error}</FieldError>}
      <Button
        type="submit"
        size="lg"
        disabled={isBusy || code.length < CODE_LENGTH}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
