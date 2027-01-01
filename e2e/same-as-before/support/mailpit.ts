// The emails that arrived in Mailpit. The same for both versions.
import { setTimeout as sleep } from "node:timers/promises";
import type { Email } from "./world.ts";

interface Found {
  messages?: { ID: string; Created: string }[];
}

/** Which email is waited for. */
export interface Wanted {
  /** A part of the link. */
  path?: string;
  /** A word of the subject. */
  word?: string;
  /** Only emails that arrived after this moment (milliseconds). */
  since?: number;
  /** Emails that a test took already: they aren't given twice. */
  taken?: Set<string>;
}

/** The newest email to this address that fits, with the link in it. */
export async function newestEmail(
  mailpit: string,
  to: string,
  wanted: Wanted,
): Promise<Email> {
  const deadline = Date.now() + 15_000;
  const query = encodeURIComponent(`to:"${to}"`);
  while (Date.now() < deadline) {
    const found = (await (
      await fetch(`${mailpit}/api/v1/search?query=${query}`)
    ).json()) as Found;
    for (const { ID, Created } of found.messages ?? []) {
      if (
        wanted.taken?.has(ID) === true ||
        Date.parse(Created) < (wanted.since ?? 0) - 2000
      )
        continue;
      const answer = await fetch(`${mailpit}/api/v1/message/${ID}`);
      const mail = (await answer.json()) as { Subject: string; Text: string };
      if (wanted.word !== undefined && !mail.Subject.includes(wanted.word))
        continue;
      const link = (mail.Text.match(/https?:\/\/\S+/g) ?? []).find((url) =>
        url.includes(wanted.path ?? ""),
      );
      if (link === undefined) continue;
      wanted.taken?.add(ID);
      return { subject: mail.Subject, text: mail.Text, link };
    }
    await sleep(200);
  }
  throw new Error(`no email for ${to} with ${JSON.stringify(wanted)}`);
}
