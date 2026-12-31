/**
 * The types a browser may open: they can't run code in it. HTML, SVG and XML can, so they are never added here
 * (DEP-FILE-14).
 */
export const SHOWN_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "application/pdf",
  "video/mp4",
  "audio/mpeg",
]);

/** @throws Error when a browser may not open this type. */
export function assertShown(contentType: string): void {
  if (!SHOWN_TYPES.has(contentType)) throw new Error(`${contentType} is only for downloading`);
}

/** The header that makes a browser save the file instead of opening it. */
export function attachment(fileName: string): string {
  return `attachment; ${nameOf(fileName)}`;
}

/** The header that lets a browser open the file. The name is for when the user saves it. */
export function inline(fileName: string): string {
  return `inline; ${nameOf(fileName)}`;
}

/** The name as RFC 8187 wants it, so every language works and no character can end the header. */
function nameOf(fileName: string): string {
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `filename*=UTF-8''${encoded}`;
}
