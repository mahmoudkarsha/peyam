import type { MemberPermission } from "@newstarters/talk-authorization";

/** One place in the menu. The label is a key of the texts below `menu`. */
export interface MenuEntry {
  label: "chats" | "calls" | "administration" | "recordings" | "organization";
  path: `/${string}`;
  /** Who sees it: the same permission that opens the page in the router. */
  permission: MemberPermission;
}

/** The menu, from top to bottom. A new page gets its entry here, its icon in `menu-icons.ts`. */
export const MENU: readonly MenuEntry[] = [
  { label: "chats", path: "/chats", permission: "conversation:read" },
  { label: "calls", path: "/calls", permission: "call:read" },
  { label: "recordings", path: "/recordings", permission: "recording:read" },
  {
    label: "administration",
    path: "/administration",
    permission: "member:update",
  },
  {
    label: "organization",
    path: "/organization",
    permission: "memberProfile:read",
  },
];

/** The entries that somebody with these permissions sees. */
export function menuFor(
  permissions: ReadonlySet<MemberPermission>,
): MenuEntry[] {
  return MENU.filter(({ permission }) => permissions.has(permission));
}

/** Whether the address is this entry's page or one below it. */
export function isOpen(entry: MenuEntry, pathname: string): boolean {
  return pathname === entry.path || pathname.startsWith(`${entry.path}/`);
}
