/** What a browser can open without running anything (DEP-FILE-14a). HTML, SVG, XML and text are never added. */
const OPENED: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "application/pdf",
  "video/mp4",
  "audio/mpeg",
]);

/** Whether a browser may open a file of this type, and not only save it. */
export const mayOpen = (contentType: string): boolean =>
  OPENED.has(contentType);

/**
 * The header that makes a browser save the file instead of opening it (DEP-FILE-14). The name is as RFC 8187 wants it, so
 * every language works and no character can end the header.
 */
export function attachment(fileName: string): string {
  return `attachment; ${nameOf(fileName)}`;
}

/**
 * The header that lets a browser open the file.
 *
 * @throws Error for a type that could run as a page: whoever asks for it has to save it.
 */
export function inline(fileName: string, contentType: string): string {
  if (!mayOpen(contentType))
    throw new Error(`A browser must not open ${contentType}`);
  return `inline; ${nameOf(fileName)}`;
}

function nameOf(fileName: string): string {
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `filename*=UTF-8''${encoded}`;
}
