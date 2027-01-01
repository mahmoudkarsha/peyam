import { describe, expect, it } from "vitest";
import { type EmailTexts, EmailWriter } from "./email-writer.js";

const TEXTS: EmailTexts = {
  ku: { subject: "{org} amade ye", text: "Bi xêr hatî", action: "Veke" },
  ar: { subject: "{org} جاهزة", text: "أهلاً", action: "فتح" },
  tr: { subject: "{org} hazır", text: "Hoş geldiniz", action: "Aç" },
  en: {
    subject: "{org} is ready on {platform}",
    text: "{org} & {unknown}",
    action: "Open {platform}",
  },
};
const writer = new EmailWriter("Example Chat");
const order = { to: "mia@example.test", texts: TEXTS, values: { org: "Acme" } };

describe("an email", () => {
  it("has the name of the platform, and says the same as text and as HTML", () => {
    const url = "https://app.example.test/?a=1&b=2";

    expect(writer.write({ ...order, locale: "en", url })).toEqual({
      to: "mia@example.test",
      subject: "Acme is ready on Example Chat",
      text: `Acme & {unknown}\n\nOpen Example Chat:\n${url}\n`,
      html:
        '<div lang="en" dir="ltr"><p>Acme &amp; {unknown}</p>' +
        '<p><a href="https://app.example.test/?a=1&amp;b=2">Open Example Chat</a></p></div>',
    });
  });

  it.each([
    ["ku", "ltr"],
    ["tr", "ltr"],
    ["ar", "rtl"],
  ] as const)("in %s is written %s", (locale, direction) => {
    const { subject, html } = writer.write({ ...order, locale });

    expect(subject).toBe(TEXTS[locale].subject.replace("{org}", "Acme"));
    expect(html).toContain(`<div lang="${locale}" dir="${direction}">`);
  });

  it("makes neither HTML nor a header of a name that somebody chose", () => {
    const { subject, html } = writer.write({
      ...order,
      locale: "en",
      values: { org: "<b>Acme</b>\r\nBcc: all@example.test" },
    });

    expect(subject).not.toMatch(/[\r\n]/);
    expect(html).toContain("&lt;b&gt;Acme&lt;/b&gt;");
  });
});
