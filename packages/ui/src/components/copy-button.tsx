import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../primitives/button";

const COPIED_MS = 2000;

/** Props of {@link CopyButton}; other props of `Button` pass through. */
export interface CopyButtonProps extends Omit<
  ComponentProps<typeof Button>,
  "onClick" | "value"
> {
  /** The text that is copied. */
  value: string;
  /** What the button is called, when "Copy" doesn't say what: "Copy the project's ID". */
  label?: string;
  /** Called after the text is in the clipboard. */
  onCopied?: () => void;
}

/** Copies a text and shows a check mark for two seconds. Screen readers hear "Copied". */
export function CopyButton({
  value,
  label,
  onCopied,
  variant = "ghost",
  size = "icon-sm",
  children,
  ...button
}: CopyButtonProps) {
  const { t } = useTranslation();
  const { copied, copy } = useCopy(value, onCopied);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        aria-label={label ?? t("copy.copy")}
        onClick={() => void copy()}
        {...button}
      >
        {copied ? (
          <CheckIcon className="text-success" aria-hidden />
        ) : (
          <CopyIcon aria-hidden />
        )}
        {children}
      </Button>
      <span role="status" className="sr-only">
        {copied && t("copy.copied")}
      </span>
    </>
  );
}

/** Copies a text, and says for two seconds that it did. */
function useCopy(value: string, onCopied: (() => void) | undefined) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => {
      setCopied(false);
    }, COPIED_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
    } catch {
      // The browser blocks the clipboard: the text stays on the page, to be copied by hand.
    }
  }

  return { copied, copy };
}
