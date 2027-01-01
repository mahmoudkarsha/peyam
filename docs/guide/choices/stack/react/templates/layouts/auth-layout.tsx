import { useTranslation } from "react-i18next";
import { Link, Outlet, ScrollRestoration } from "react-router";
import { usePageFocus } from "./use-page-focus";

/** The pages before the login: one narrow column in the middle. */
export function AuthLayout() {
  const { t } = useTranslation();
  usePageFocus();
  return (
    <div className="mx-auto grid min-h-dvh max-w-sm content-start gap-8 p-4 md:pt-24">
      <header>
        <Link to="/" className="font-medium">
          {t("menu.appName")}
        </Link>
      </header>
      <main tabIndex={-1} className="outline-none">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
