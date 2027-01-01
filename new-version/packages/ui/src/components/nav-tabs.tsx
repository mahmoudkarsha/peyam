import { cn } from "cn";
import { NavLink } from "react-router";

/** One tab of {@link NavTabs}. */
export interface NavTab {
  label: string;
  to: string;
  /** Only the address itself counts as this tab, not the ones below it. */
  end?: boolean;
}

/** Props of {@link NavTabs}. */
export interface NavTabsProps {
  /** What the tabs are a choice of, for screen readers: "Organization". */
  label: string;
  tabs: readonly NavTab[];
}

/**
 * Tabs that are pages: each has its own address, so they are links, and the open one is marked as the current page.
 * A phone scrolls them sideways.
 */
export function NavTabs({ label, tabs }: NavTabsProps) {
  return (
    <nav aria-label={label} className="mb-6 overflow-x-auto border-b">
      <ul className="flex w-max gap-1">
        {tabs.map(({ to, label: text, end = false }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium",
                  isActive
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )
              }
            >
              {text}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
