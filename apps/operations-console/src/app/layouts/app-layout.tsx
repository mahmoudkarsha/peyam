import { ThemeToggle } from "@newstarters/talk-ui/components/theme-toggle";
import { Separator } from "@newstarters/talk-ui/primitives/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@newstarters/talk-ui/primitives/sidebar";
import { useTranslation } from "react-i18next";
import { Outlet, ScrollRestoration, useNavigation } from "react-router";
import { SecondFactorReminder, UserMenu } from "@/features/authentication";
import { AppMenu } from "@/features/shell";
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
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-2 backdrop-blur md:rounded-t-xl md:px-4">
          <SidebarTrigger className="size-11 md:size-8" />
          <Separator orientation="vertical" className="h-4 self-center!" />
          <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium">
            {t("menu.brandText")}
          </p>
          <ThemeToggle />
        </header>
        <div
          id="content"
          tabIndex={-1}
          aria-busy={isLoading}
          className="mx-auto w-full max-w-6xl min-w-0 p-4 outline-none aria-busy:opacity-60 md:p-6"
        >
          <SecondFactorReminder />
          <Outlet />
        </div>
      </SidebarInset>
      <ScrollRestoration />
    </SidebarProvider>
  );
}
