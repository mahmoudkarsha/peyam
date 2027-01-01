import { useEffect } from "react";

const NUMBER = /^\(\d+\+?\) /;

/** "(3) " before the name of the tab, whichever page names it, while something is unread. */
export function useUnreadTitle(count: number): void {
  useEffect(() => {
    const write = () => {
      const name = document.title.replace(NUMBER, "");
      const number = count > 99 ? "99+" : String(count);
      const wanted = count === 0 ? name : `(${number}) ${name}`;
      if (document.title !== wanted) document.title = wanted;
    };
    write();
    // Each page writes its own name, also later and in another language.
    const observer = new MutationObserver(write);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      document.title = document.title.replace(NUMBER, "");
    };
  }, [count]);
}
