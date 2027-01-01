import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "../primitives/skeleton";

/** Props of {@link StatTile}. */
export interface StatTileProps {
  /** What the number counts: "Runs (24h)". */
  label: string;
  value: ReactNode;
  /** A second line under the value, such as what it is a share of. */
  hint?: ReactNode;
  icon?: LucideIcon;
  isLoading?: boolean;
}

/** One headline number of a dashboard. */
export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  isLoading = false,
}: StatTileProps) {
  return (
    <div className="min-w-0 rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {Icon && (
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        )}
      </div>
      {isLoading ? (
        <Skeleton className="mt-2 h-7 w-24" />
      ) : (
        <p className="mt-1 text-2xl font-semibold tracking-tight break-words tabular-nums">
          {value}
        </p>
      )}
      {hint !== undefined && !isLoading && (
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
