/**
 * The header that makes a browser save the file instead of opening it (DEP-FILE-14). The name is as RFC 8187 wants it, so
 * every language works and no character can end the header.
 */
export function attachment(fileName: string): string {
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename*=UTF-8''${encoded}`;
}
