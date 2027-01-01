import {
  BuildingIcon,
  type LucideIcon,
  MessagesSquareIcon,
  PhoneIcon,
  Settings2Icon,
  VideoIcon,
} from "lucide-react";
import type { MenuEntry } from "../domain/navigation";

/** The icon of each entry of the menu. */
export const MENU_ICONS: Record<MenuEntry["label"], LucideIcon> = {
  chats: MessagesSquareIcon,
  calls: PhoneIcon,
  recordings: VideoIcon,
  administration: Settings2Icon,
  organization: BuildingIcon,
};
