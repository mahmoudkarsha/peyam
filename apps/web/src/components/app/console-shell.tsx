import { ChevronsUpDownIcon, LogOutIcon, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useDir } from '@/components/app/providers';
import { ThemeSubmenu } from '@/components/app/theme-menu';
import { UserAvatar } from '@/components/app/user-avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { useSession } from '@/stores/session';

export type ConsoleNavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match the path exactly (index routes). */
  end?: boolean;
  /** Mirror the icon in RTL (directional icons such as "back"). */
  flip?: boolean;
};

export type ConsoleNavGroup = { label?: string; items: ConsoleNavItem[] };

function isActive(pathname: string, item: ConsoleNavItem) {
  return item.end ? pathname === item.to || pathname === `${item.to}/` : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function NavItems({ items }: { items: ConsoleNavItem[] }) {
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.to}>
          <SidebarMenuButton asChild isActive={isActive(pathname, item)} tooltip={item.label}>
            <Link to={item.to} onClick={() => isMobile && setOpenMobile(false)}>
              <item.icon className={item.flip ? 'rtl:-scale-x-100' : undefined} />
              <span>{item.label}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

function ConsoleUserMenu() {
  const { t } = useTranslation();
  const me = useSession((s) => s.me);
  const signOut = useSession((s) => s.signOut);
  if (!me) return null;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent" data-testid="user-menu">
              <UserAvatar name={me.user.name} src={me.user.image} seed={me.user.id} size={32} />
              <span className="grid min-w-0 flex-1 text-start leading-tight">
                <span className="truncate text-sm font-medium">{me.user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{me.user.email}</span>
              </span>
              <ChevronsUpDownIcon className="ms-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{me.user.email}</DropdownMenuLabel>
            <DropdownMenuGroup>
              <ThemeSubmenu />
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => void signOut()} data-testid="sign-out">
              <LogOutIcon className="rtl:-scale-x-100" /> {t('auth.signOut')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/**
 * Layout for the org admin (/admin) and platform (/platform) consoles: a collapsible
 * sidebar (a sheet on mobile) on the start edge, and a scrolling content area.
 */
export function ConsoleShell({
  title,
  subtitle,
  icon: Icon,
  nav,
  testId,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  nav: ConsoleNavGroup[];
  testId?: string;
  children: ReactNode;
}) {
  const dir = useDir();
  return (
    // The shadcn sidebar is fixed to the viewport; pin it inside this box instead so the
    // impersonation banner above it stays visible.
    <SidebarProvider className="relative h-full min-h-0" data-testid={testId}>
      <Sidebar side={dir === 'rtl' ? 'right' : 'left'} collapsible="icon" className="absolute h-full">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" className="pointer-events-none" tabIndex={-1}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <Icon className="size-4" />
                </span>
                <span className="grid min-w-0 flex-1 text-start leading-tight">
                  <span className="truncate font-semibold" title={title}>
                    {title}
                  </span>
                  {subtitle && <span className="truncate text-xs text-muted-foreground">{subtitle}</span>}
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          {nav.map((group, i) => (
            <SidebarGroup key={group.label ?? i}>
              {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <NavItems items={group.items} />
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <ConsoleUserMenu />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ms-1" />
          <Separator orientation="vertical" className="me-1 data-[orientation=vertical]:h-4" />
          <span className="truncate text-sm font-medium text-muted-foreground">{title}</span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin" data-testid="console-main">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
