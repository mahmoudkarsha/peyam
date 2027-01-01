/** One page of the console in the menu. The label is a key of the texts below `menu`. */
export interface MenuEntry {
  label:
    | "overview"
    | "customers"
    | "organizations"
    | "users"
    | "plans"
    | "payments"
    | "settings"
    | "mail"
    | "jobs"
    | "auditLog";
  path: `/${string}`;
  /** Turned on by the feature that writes the page. Until then the menu doesn't show it. */
  isBuilt: boolean;
}

/** A group of entries with a heading. */
export interface MenuGroup {
  label: "customersGroup" | "platformGroup";
  entries: readonly MenuEntry[];
}

const page = (
  label: MenuEntry["label"],
  path: MenuEntry["path"],
  isBuilt = false,
): MenuEntry => ({ label, path, isBuilt });

/** Every page, in the order of the menu. */
export const MENU: readonly MenuGroup[] = [
  {
    label: "customersGroup",
    entries: [
      page("overview", "/", true),
      page("customers", "/customers"),
      page("organizations", "/organizations"),
      page("users", "/users"),
      page("plans", "/plans"),
      page("payments", "/payments"),
    ],
  },
  {
    label: "platformGroup",
    entries: [
      page("settings", "/settings"),
      page("mail", "/mail"),
      page("jobs", "/jobs"),
      page("auditLog", "/audit-log"),
    ],
  },
];

/** The menu with only the pages that exist. Groups without one are left out. */
export function builtMenu(menu: readonly MenuGroup[] = MENU): MenuGroup[] {
  return menu.flatMap(({ label, entries }) => {
    const built = entries.filter(({ isBuilt }) => isBuilt);
    return built.length === 0 ? [] : [{ label, entries: built }];
  });
}

/** Whether the address is this entry's page or one below it. Everything lies below the start page, so that has to match. */
export function isOpen({ path }: MenuEntry, pathname: string): boolean {
  return pathname === path || (path !== "/" && pathname.startsWith(`${path}/`));
}
