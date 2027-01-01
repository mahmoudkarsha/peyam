import type { Locale } from "@/shared/languages/locale.js";
import type { Email } from "./email-sender.js";

/** The words of one email in one language. `{platform}` and the names of `values` in curly brackets are filled in. */
export interface EmailText {
  readonly subject: string;
  readonly text: string;
  /** The words on the link. */
  readonly action?: string;
}

/** An email in every language that people can choose. */
export type EmailTexts = Readonly<Record<Locale, EmailText>>;

/** One email for one person. */
export interface EmailOrder {
  readonly to: string;
  readonly locale: Locale;
  readonly texts: EmailTexts;
  readonly values?: Readonly<Record<string, string>>;
  /** Where the link leads. Only for texts with an `action`. */
  readonly url?: string;
}

const CODES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Writes emails in the language of who gets them, with the name of the platform. */
export class EmailWriter {
  /** @param platform - The setting `PLATFORM_NAME`. */
  constructor(private readonly platform: string) {}

  /** The same content as text and as HTML. */
  write({ to, locale, texts, values = {}, url }: EmailOrder): Email {
    const known: Readonly<Partial<Record<string, string>>> = {
      ...values,
      platform: this.platform,
    };
    const filled = (text: string) =>
      text.replaceAll(
        /\{(\w+)\}/g,
        (sign, name: string) => known[name] ?? sign,
      );
    const { subject, text, action } = texts[locale];
    const words = filled(text);
    const link =
      action === undefined || url === undefined
        ? undefined
        : { action: filled(action), url };
    const direction = locale === "ar" ? "rtl" : "ltr";
    return {
      to,
      // A name with a line break would begin another header.
      subject: filled(subject).replaceAll(/\s+/g, " "),
      text: `${words}\n${link === undefined ? "" : `\n${link.action}:\n${link.url}\n`}`,
      html: `<div lang="${locale}" dir="${direction}"><p>${escapeHtml(words)}</p>${
        link === undefined
          ? ""
          : `<p><a href="${escapeHtml(link.url)}">${escapeHtml(link.action)}</a></p>`
      }</div>`,
    };
  }
}

/** A name that somebody chose must not become HTML in the email (SEC-IO). */
function escapeHtml(text: string): string {
  return text.replaceAll(/[&<>"']/g, (sign) => CODES[sign] ?? sign);
}
