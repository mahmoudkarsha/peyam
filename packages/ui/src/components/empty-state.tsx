import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "../primitives/empty";

/** Props of {@link EmptyState}. */
export interface EmptyStateProps {
  /** What would be here. It is decoration. */
  icon?: LucideIcon;
  /** What belongs here, or that nothing was found: "No chats yet". */
  title: string;
  /** What this is for, in a sentence or two. */
  description?: ReactNode;
  /** What the user can do about it: a button that adds the first one, or that clears the filters. */
  action?: ReactNode;
}

/** Stands where a list would be when there is nothing in it. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <Empty className="py-14">
      <EmptyHeader>
        {Icon && (
          <EmptyMedia variant="icon">
            <Icon aria-hidden />
          </EmptyMedia>
        )}
        {/* A heading, so that screen readers find the state by its title. */}
        <h2 className="text-sm font-medium tracking-tight">{title}</h2>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
