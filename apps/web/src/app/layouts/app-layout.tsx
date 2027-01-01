import { ThemeToggle } from "@newstarters/talk-ui/components/theme-toggle";
import { Separator } from "@newstarters/talk-ui/primitives/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@newstarters/talk-ui/primitives/sidebar";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import {
  Outlet,
  ScrollRestoration,
  useMatches,
  useNavigation,
} from "react-router";
import { OtherOwnersNotice } from "@/features/administration";
import { UserMenu, useUser } from "@/features/authentication";
import { PushBridge } from "@/features/notifications";
import { RecordingNotice } from "@/features/organization";
import { AppMenu } from "@/features/shell";
import { FILLS_A_PHONE } from "./fills-a-phone";
import { usePageFocus } from "./use-page-focus";

/** Every page after the login: the menu beside the page, or behind a button on a phone. */
export function AppLayout() {
  const { t } = useTranslation();
  const isLoading = useNavigation().state === "loading";
  usePageFocus();

  return (
    <SidebarProvider>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        {t("menu.skip")}
      </a>
      <AppMenu footer={<UserMenu />} />
      <SidebarInset className="min-w-0">
        <TopBar />
        <div
          id="content"
          tabIndex={-1}
          aria-busy={isLoading}
          className="flex min-h-0 flex-1 flex-col outline-none aria-busy:opacity-60"
        >
          <Outlet />
        </div>
      </SidebarInset>
      <Notices />
      <PushBridge />
      <ScrollRestoration />
    </SidebarProvider>
  );
}

/** What has to be told to somebody on whatever page they are. */
function Notices() {
  const { data: user } = useUser();
  return (
    <>
      <RecordingNotice organization={user?.activeOrganization?.name} />
      <OtherOwnersNotice />
    </>
  );
}

/** Stays at the top while the page scrolls. */
function TopBar() {
  const { data: user } = useUser();
  const isCovered = useMatches().some(({ handle }) => handle === FILLS_A_PHONE);
  return (
    <header
      className={cn(
        "sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-2 backdrop-blur md:rounded-t-xl md:px-4",
        isCovered && "max-md:hidden",
      )}
    >
      <SidebarTrigger className="size-11 md:size-8" />
      <Separator orientation="vertical" className="h-4 self-center!" />
      <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium">
        {user?.activeOrganization?.name}
      </p>
      <ThemeToggle />
    </header>
  );
}
