import type { ReactNode } from "react";
import { LanguageMenu } from "../language-menu";
import { Wordmark } from "../logo";
import { ThemeToggle } from "../theme-toggle";

/** Props of {@link AuthLayout}. */
export interface AuthLayoutProps {
  platformName: string;
  /** The panel at the end of a wide screen, a `BrandPanel`. */
  panel: ReactNode;
  /** The card with the form, an `AuthCard`. */
  children: ReactNode;
}

/** The pages before the login: the name, the language and the form in one half, a word about the platform in the other. */
export function AuthLayout({ platformName, panel, children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4 p-4 md:p-10">
        <header className="flex items-center justify-between gap-4">
          <Wordmark name={platformName} />
          <div className="flex shrink-0 items-center gap-1">
            <LanguageMenu />
            <ThemeToggle />
          </div>
        </header>
        <main
          tabIndex={-1}
          className="flex flex-1 items-center justify-center outline-none"
        >
          {children}
        </main>
      </div>
      {panel}
    </div>
  );
}
