/** One slash and no other: `//…` is another website. Browsers drop tabs and line breaks, so those count as one too. */
const OUR_PATH = /^\/(?![/\\])[^\t\n\r]*$/;

/**
 * Where to go after the login: the page that was wanted, or the start. Only a path of this app counts, so a link can't
 * send somebody to another website (REACT-LOGIN-02d).
 */
export function nextPage(wanted: string | null): string {
  return wanted !== null && OUR_PATH.test(wanted) ? wanted : "/";
}

/** The address of the login that comes back to the page that was asked for. */
export function signInAddress(path: string, search: string): string {
  const wanted = `${path}${search}`;
  return wanted === "/"
    ? "/sign-in"
    : `/sign-in?redirect=${encodeURIComponent(wanted)}`;
}

/** A link to another page of the login that keeps where the user wanted to go. */
export function withRedirect(
  page: string,
  next: string,
  more: Record<string, string> = {},
): string {
  const params = new URLSearchParams({
    ...(next === "/" ? {} : { redirect: next }),
    ...more,
  });
  const query = params.toString();
  return query === "" ? page : `${page}?${query}`;
}
