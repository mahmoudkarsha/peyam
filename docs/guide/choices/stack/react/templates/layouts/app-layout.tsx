import { Menu, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigation,
} from "react-router";
import { UserMenu } from "@/features/authentication";
import { Button } from "@/shared/ui/primitives/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/primitives/sheet";
import { usePageFocus } from "./use-page-focus";

/** The app's menu. `label` is the key of the text. */
const LINKS = [{ to: "/orders", label: "orders.title" }] as const;

/** Every page after logging in: the menu next to the page, or behind a button on a phone. */
export function AppLayout() {
  const { t } = useTranslation();
  const isLoading = useNavigation().state === "loading";
  usePageFocus();

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        {t("menu.skip")}
      </a>
      <header className="flex items-center gap-2 border-b p-2 md:hidden">
        <PhoneMenu />
        <span className="font-medium">{t("menu.appName")}</span>
      </header>
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r bg-sidebar p-4 text-sidebar-foreground md:block">
        <MenuContent />
      </aside>
      <main
        id="content"
        tabIndex={-1}
        aria-busy={isLoading}
        className="p-4 outline-none transition-opacity aria-busy:opacity-60 md:p-6"
      >
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}

function PhoneMenu() {
  const { t } = useTranslation();
  const { key } = useLocation();
  // Open belongs to one entry of the history, so "back" closes the menu too.
  const [openAt, setOpenAt] = useState<string>();
  const close = () => {
    setOpenAt(undefined);
  };

  return (
    <Sheet
      open={openAt === key}
      onOpenChange={(isOpen) => {
        setOpenAt(isOpen ? key : undefined);
      }}
    >
      <SheetTrigger
        render={<Button variant="ghost" className="size-11" />}
        aria-label={t("menu.open")}
      >
        <Menu aria-hidden />
      </SheetTrigger>
      <SheetContent side="left" showCloseButton={false}>
        <div className="flex items-center justify-between p-2 pl-4">
          <SheetTitle>{t("menu.title")}</SheetTitle>
          <SheetClose
            render={<Button variant="ghost" className="size-11" />}
            aria-label={t("menu.close")}
          >
            <X aria-hidden />
          </SheetClose>
        </div>
        <div className="overflow-y-auto px-4 pb-4">
          <MenuContent onOpenPage={close} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function MenuContent({ onOpenPage }: { onOpenPage?: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <nav aria-label={t("menu.main")}>
        <ul className="grid gap-1">
          {LINKS.map(({ to, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                onClick={onOpenPage}
                className="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-sidebar-accent aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold"
              >
                {t(label)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <UserMenu />
    </>
  );
}
