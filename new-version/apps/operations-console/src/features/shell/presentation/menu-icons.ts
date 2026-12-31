import {
  BuildingIcon,
  ContactIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  type LucideIcon,
  MailIcon,
  ReceiptTextIcon,
  ScrollTextIcon,
  SlidersHorizontalIcon,
  UsersIcon,
} from "lucide-react";
import type { MenuEntry } from "../domain/navigation";

/** The icon of each entry of the menu. */
export const MENU_ICONS: Record<MenuEntry["label"], LucideIcon> = {
  overview: LayoutDashboardIcon,
  customers: ContactIcon,
  organizations: BuildingIcon,
  users: UsersIcon,
  plans: ReceiptTextIcon,
  payments: CreditCardIcon,
  settings: SlidersHorizontalIcon,
  mail: MailIcon,
  jobs: ListChecksIcon,
  auditLog: ScrollTextIcon,
};
