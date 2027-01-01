import type { ReactNode } from "react";

/** Props of {@link EmptyState}. */
export interface EmptyStateProps {
  /** What belongs here, or that nothing was found: "No orders yet". */
  title: string;
  /** What the user can do about it: a button that adds the first one, or that clears the filters. */
  action?: ReactNode;
}

/** Stands where a list would be when there is nothing in it. */
export function EmptyState({ title, action }: EmptyStateProps) {
  return (
    <div className="grid justify-items-center gap-3 rounded-lg border border-dashed p-10 text-center">
      <p className="text-muted-foreground">{title}</p>
      {action}
    </div>
  );
}
