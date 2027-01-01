/** A part of a text: plain, or a link that may be opened. */
export type TextPart =
  { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

// Only these become links. Anything else, such as `javascript:`, stays text.
const LINK = /\b(?:https?:\/\/|mailto:)[^\s<>"']+/giu;
const ENDS_A_SENTENCE = /[.,;:!?)\]}»”؟،]+$/u;

/** Splits a text of a user into plain parts and links. The page draws both as text, never as HTML. */
export function linkParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let done = 0;
  for (const match of text.matchAll(LINK)) {
    const found = match[0].replace(ENDS_A_SENTENCE, "");
    const href = safeHref(found);
    if (href === undefined) continue;
    if (match.index > done)
      parts.push({ kind: "text", text: text.slice(done, match.index) });
    parts.push({ kind: "link", text: found, href });
    done = match.index + found.length;
  }
  if (done < text.length) parts.push({ kind: "text", text: text.slice(done) });
  return parts;
}

/** The address, when it is one of the web or of an email. */
export function safeHref(address: string): string | undefined {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return undefined;
  }
  return ["http:", "https:", "mailto:"].includes(url.protocol)
    ? url.href
    : undefined;
}
