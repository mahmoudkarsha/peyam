import { Wordmark } from "@newstarters/talk-ui/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@newstarters/talk-ui/primitives/sidebar";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { type User, useUser } from "@/features/authentication";
import { useUnreadCount } from "@/features/conversations";
import { appConfig } from "@/shared/config/app-config";
import { isOpen, type MenuEntry, menuFor } from "../domain/navigation";
import { MENU_ICONS } from "./menu-icons";
import { CurrentOrganization } from "./organization-tile";
import { OrganizationSwitcher } from "./organization-switcher";
import { useUnreadTitle } from "./use-unread-title";

/** The menu beside every page: the organization, its places and, at the foot, the account. */
export function AppMenu({ footer }: { footer: ReactNode }) {
  const { data: user } = useUser();
  const unread = useUnreadCount();
  useUnreadTitle(unread);
  return (
    <Sidebar variant="inset" collapsible="icon">
      <PhoneHeader />
      {user && (
        <>
          <SidebarHeader>
            <Organization user={user} />
          </SidebarHeader>
          <SidebarContent>
            <Places permissions={user.permissions} unread={unread} />
          </SidebarContent>
        </>
      )}
      <SidebarFooter>{footer}</SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** A phone's menu lies over the page, so it needs a button that closes it (REACT-PAGE-07). */
function PhoneHeader() {
  const { t } = useTranslation();
  const { isMobile, setOpenMobile } = useSidebar();
  if (!isMobile) return null;
  return (
    <div className="flex items-center justify-between gap-2 ps-4 pe-2 pt-2">
      <Wordmark name={appConfig.platformName} />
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
    </div>
  );
}

/** Most people have one organization, and see only its name. */
function Organization({ user }: { user: User }) {
  const current = user.activeOrganization;
  if (current === undefined) return null;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        {user.organizations.length > 1 ? (
          <OrganizationSwitcher
            organizations={user.organizations}
            current={current}
          />
        ) : (
          <CurrentOrganization organization={current} />
        )}
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function Places({
  permissions,
  unread,
}: Pick<User, "permissions"> & { unread: number }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("menu.main")}>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {menuFor(permissions).map((entry) => (
              <Place
                key={entry.path}
                entry={entry}
                count={entry.label === "chats" ? unread : 0}
              />
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
}

function Place({ entry, count }: { entry: MenuEntry; count: number }) {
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
        {count > 0 && (
          <span className="sr-only">, {t("menu.unread", { count })}</span>
        )}
      </SidebarMenuButton>
      {count > 0 && (
        <SidebarMenuBadge aria-hidden>
          {count > 99 ? "99+" : count}
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  );
}
