import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "../primitives/dropdown-menu";
import { useTheme, type Theme } from "./theme-provider";

/** The three themes as choices inside a menu, such as the user menu. */
export function ThemeRadioItems() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenuRadioGroup
      value={theme}
      onValueChange={(value) => {
        setTheme(value as Theme);
      }}
    >
      <DropdownMenuRadioItem value="light">
        <SunIcon className="size-4" aria-hidden /> {t("theme.light")}
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="dark">
        <MoonIcon className="size-4" aria-hidden /> {t("theme.dark")}
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="system">
        <MonitorIcon className="size-4" aria-hidden /> {t("theme.system")}
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
}
