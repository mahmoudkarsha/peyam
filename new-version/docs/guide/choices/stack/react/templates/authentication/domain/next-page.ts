/** One slash and no other: `//…` is another website. Browsers drop tabs and line breaks, so those count as one too. */
const OUR_PATH = /^\/(?![/\\])[^\t\n\r]*$/;

/**
 * Where to go after the login: the page that asked for it.
 *
 * @param wanted - From the address, so anybody can have written it. Only a path of this app counts.
 */
export function nextPage(wanted: string | null): string {
  return wanted !== null && OUR_PATH.test(wanted) ? wanted : "/";
}
