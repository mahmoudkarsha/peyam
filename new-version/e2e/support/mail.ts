import { type APIRequestContext, expect } from "@playwright/test";
import { MAIL } from "../addresses.config.ts";

/**
 * Waits for the newest email to this address, and gives the first link in it.
 *
 * @param subject - A word of the subject, when the address gets several emails.
 */
export async function linkInEmail(
  request: APIRequestContext,
  address: string,
  subject?: string,
): Promise<string> {
  const query = `to:"${address}"${subject === undefined ? "" : ` subject:"${subject}"`}`;
  let text = "";
  await expect(async () => {
    const answer = await request.get(`${MAIL}/view/latest.txt`, {
      params: { query },
    });
    expect(answer.status(), `an email for ${query}`).toBe(200);
    text = await answer.text();
  }).toPass({ timeout: 15_000 });
  const [link] = /https?:\/\/\S+/.exec(text) ?? [];
  if (link === undefined) throw new Error(`no link in the email for ${query}`);
  return link;
}
