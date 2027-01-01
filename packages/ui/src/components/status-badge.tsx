import { cn } from "cn";

const TONES = {
  neutral: ["bg-muted text-muted-foreground", "bg-muted-foreground"],
  info: ["bg-primary/10 text-primary", "bg-primary"],
  success: ["bg-success/10 text-success", "bg-success"],
  warning: ["bg-warning/10 text-warning", "bg-warning"],
  danger: ["bg-destructive/10 text-destructive", "bg-destructive"],
} as const;

/** The colour of a {@link StatusBadge}. */
export type StatusTone = keyof typeof TONES;

/** Props of {@link StatusBadge}. */
export interface StatusBadgeProps {
  /** The state in words: the colour never says it alone (REACT-A11Y-05). */
  label: string;
  tone?: StatusTone;
  className?: string;
}

/** A small pill with a dot and the word for a state. */
export function StatusBadge({
  label,
  tone = "neutral",
  className,
}: StatusBadgeProps) {
  const [pill, dot] = TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        pill,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  );
}
