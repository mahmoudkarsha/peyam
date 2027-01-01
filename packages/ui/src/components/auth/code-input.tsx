import {
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
} from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { CODE_LENGTH, normalizeDigits } from "./code.ts";

/** Props of {@link CodeInput}. */
export interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  /** All digits are there. */
  onComplete?: (value: string) => void;
  /** What the boxes ask for: "Code from your app". */
  label: string;
  /** The ID of the error that stands under the boxes. */
  errorId?: string | undefined;
  isInvalid?: boolean;
  isDisabled?: boolean;
}

/**
 * The boxes of a six-digit code. Typing goes on to the next box, Backspace back to the one before, and a pasted code fills them
 * all. A code is read from left to right in every language.
 */
export function CodeInput(props: CodeInputProps) {
  const { value, label } = props;
  const { t } = useTranslation();
  const boxes = useCodeBoxes(props);
  return (
    <div role="group" aria-label={label} dir="ltr" className="flex">
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        <input
          key={index}
          {...boxes(index)}
          value={value[index] ?? ""}
          aria-label={t("code.digit", {
            position: index + 1,
            length: CODE_LENGTH,
          })}
          aria-describedby={props.errorId}
          aria-invalid={props.isInvalid ? true : undefined}
          disabled={props.isDisabled}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          className={cn(
            "relative h-11 w-full max-w-11 min-w-0 border-y border-e border-input bg-transparent text-center text-lg font-medium transition-all outline-none dark:bg-input/30",
            "first:rounded-s-lg first:border-s last:rounded-e-lg",
            "focus:z-10 focus:border-ring focus:ring-3 focus:ring-ring/50",
            "disabled:cursor-not-allowed disabled:opacity-50",
            props.isInvalid &&
              "border-destructive focus:border-destructive focus:ring-destructive/20",
          )}
        />
      ))}
    </div>
  );
}

/** What each box does with keys, clicks and pasted text. */
function useCodeBoxes(props: CodeInputProps) {
  const { value } = props;
  const { register, focus, goTo } = useBoxFocus(value);
  const { write, remove } = codeChanges(props, goTo);

  return (index: number) => ({
    ref: register(index),
    onChange: (event: { target: HTMLInputElement }) => {
      // Typing over a full box replaces its digit. A phone that fills in a whole code writes it into one box.
      const typed = event.target.value;
      const isWhole = normalizeDigits(typed).length === CODE_LENGTH;
      write(Math.min(index, value.length), isWhole ? typed : typed.slice(-1));
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Backspace") remove(index);
      else if (event.key === "ArrowLeft") focus(index - 1);
      else if (event.key === "ArrowRight") focus(index + 1);
      else return;
      event.preventDefault();
    },
    onPaste: (event: ClipboardEvent<HTMLInputElement>) => {
      event.preventDefault();
      write(index, event.clipboardData.getData("text"));
    },
    onFocus: (event: FocusEvent<HTMLInputElement>) => {
      // The digits stay in order: a click behind the last one goes to the first empty box.
      if (focus(index) === index) event.target.select();
    },
  });
}

/** Which box has the focus: never one behind the first empty box. */
function useBoxFocus(value: string) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  // How many digits are there. The next box gets the focus before the new value is drawn, so `value` would be too old.
  const filled = useRef(value.length);
  useEffect(() => {
    filled.current = value.length;
  }, [value]);

  const focus = (index: number): number => {
    const last = Math.min(filled.current, CODE_LENGTH - 1);
    const box = Math.max(0, Math.min(index, last));
    inputs.current[box]?.focus();
    return box;
  };
  return {
    register: (index: number) => (element: HTMLInputElement | null) => {
      inputs.current[index] = element;
    },
    focus,
    /** Goes to a box of a code that now has this many digits. */
    goTo: (index: number, length: number) => {
      filled.current = length;
      focus(index);
    },
  };
}

/** Writes digits from a box on, and takes the one of a box away with all behind it. */
function codeChanges(
  { value, onChange, onComplete }: CodeInputProps,
  goTo: (box: number, length: number) => void,
) {
  return {
    write: (index: number, typed: string) => {
      const digits = normalizeDigits(typed);
      if (digits === "") return;
      const end = index + digits.length;
      const next = (value.slice(0, index) + digits + value.slice(end)).slice(
        0,
        CODE_LENGTH,
      );
      onChange(next);
      goTo(end, next.length);
      if (next.length === CODE_LENGTH) onComplete?.(next);
    },
    remove: (index: number) => {
      const cut = value[index] === undefined ? index - 1 : index;
      if (cut < 0) return;
      onChange(value.slice(0, cut));
      goTo(cut, cut);
    },
  };
}
