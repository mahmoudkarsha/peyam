import type { ReactNode } from "react";

/** Something short about a call, at the top of the page. What it says is read out by `CallNews`. */
export function CallCard({
  label,
  children,
  actions,
}: {
  label: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="fixed inset-x-2 top-2 z-40 mx-auto flex max-w-md flex-wrap items-center gap-2 rounded-xl border bg-popover p-3 text-sm text-popover-foreground shadow-lg"
    >
      <div className="min-w-40 flex-1">{children}</div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </section>
  );
}
