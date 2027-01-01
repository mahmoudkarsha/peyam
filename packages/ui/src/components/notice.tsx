import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";

const TONES = {
  info: "border-primary/30 bg-primary/5 [&>svg]:text-primary",
  success: "border-success/30 bg-success/5 [&>svg]:text-success",
  warning: "border-warning/30 bg-warning/5 [&>svg]:text-warning",
  danger: "border-destructive/30 bg-destructive/5 [&>svg]:text-destructive",
} as const;

/** Props of {@link Notice}. */
export interface NoticeProps {
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  /** What happened or what the reader has to know, in a sentence or two. It may hold a link. */
  children: ReactNode;
  /** A button at the end. */
  action?: ReactNode;
}

/** A strip on a page with something that the reader should know there. A short confirmation is a toast. */
export function Notice({
  icon: Icon,
  tone = "info",
  children,
  action,
}: NoticeProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-2 rounded-lg border p-3 text-sm",
        TONES[tone],
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}
