import { useEffect, useRef } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router";

/**
 * Moves the focus to the new page's title when the address changes, so screen readers say where the user is now
 * and Tab goes on from there (REACT-A11Y-03). Every layout calls it.
 */
export function usePageFocus(): void {
  const { pathname } = useLocation();
  const isPop = useNavigationType() === NavigationType.Pop;
  const shown = useRef<string>(undefined);

  useEffect(() => {
    // The browser has just loaded the app: it starts at the top by itself.
    const isFirst = shown.current === undefined && isPop;
    const isSamePage = shown.current === pathname;
    shown.current = pathname;
    if (isFirst || isSamePage) return;
    const title =
      document.querySelector<HTMLElement>("main h1") ??
      document.querySelector<HTMLElement>("main");
    if (title === null) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true }); // <ScrollRestoration /> decides about scrolling
  }, [pathname, isPop]);
}
