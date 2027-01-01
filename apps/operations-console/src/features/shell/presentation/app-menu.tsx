import { LogoMark } from "@newstarters/talk-ui/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@newstarters/talk-ui/primitives/sidebar";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { builtMenu, isOpen, type MenuEntry } from "../domain/navigation";
import { MENU_ICONS } from "./menu-icons";

/** The menu beside every page: whose console this is, its pages and, at the foot, the account. */
export function AppMenu({ footer }: { footer: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <Brand />
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label={t("menu.main")}>
          {builtMenu().map(({ label, entries }) => (
            <SidebarGroup key={label}>
              <SidebarGroupLabel>{t(`menu.${label}`)}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {entries.map((entry) => (
                    <MenuLink key={entry.path} entry={entry} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter>{footer}</SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** Says that this is the platform's side, so that nobody mistakes it for the customers' app. */
function Brand() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-12 min-w-0 flex-1 items-center gap-2 overflow-hidden p-2 group-data-[collapsible=icon]:p-0">
        <LogoMark />
        <span className="grid flex-1 text-start text-sm leading-tight">
          <span className="truncate font-semibold">{t("menu.brand")}</span>
          <span className="truncate text-xs text-muted-foreground">
            {t("menu.brandText")}
          </span>
        </span>
      </div>
      <CloseButton />
    </div>
  );
}

/** A phone's menu lies over the page, so it needs a button that closes it (REACT-PAGE-07). */
function CloseButton() {
  const { t } = useTranslation();
  const { isMobile, setOpenMobile } = useSidebar();
  if (!isMobile) return null;
  return (
    <button
      type="button"
      aria-label={t("menu.close")}
      className="flex size-11 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      onClick={() => {
        setOpenMobile(false);
      }}
    >
      <XIcon aria-hidden className="size-4" />
    </button>
  );
}

function MenuLink({ entry }: { entry: MenuEntry }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();
  const Icon = MENU_ICONS[entry.label];
  const label = t(`menu.${entry.label}`);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isOpen(entry, pathname)}
        tooltip={label}
        render={
          <Link
            to={entry.path}
            onClick={() => {
              setOpenMobile(false);
            }}
          />
        }
      >
        <Icon aria-hidden />
        <span>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
