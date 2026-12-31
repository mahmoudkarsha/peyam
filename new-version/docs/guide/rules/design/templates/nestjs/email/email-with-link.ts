import type { Email } from "./email-sender.js";

/** What an email with one link says. */
export interface LinkContent {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  /** The words on the link, such as "Confirm my address". */
  readonly action: string;
  readonly url: string;
}

const CODES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** A name that somebody chose must not become HTML in the email (SEC-IO). */
function escapeHtml(text: string): string {
  return text.replaceAll(/[&<>"']/g, (sign) => CODES[sign] ?? sign);
}

/** Writes the same content as text and as HTML. */
export function emailWithLink(content: LinkContent): Email {
  const { to, subject, text, action, url } = content;
  return {
    to,
    subject,
    text: `${text}\n\n${action}:\n${url}\n`,
    html: `<p>${escapeHtml(text)}</p><p><a href="${escapeHtml(url)}">${escapeHtml(action)}</a></p>`,
  };
}
