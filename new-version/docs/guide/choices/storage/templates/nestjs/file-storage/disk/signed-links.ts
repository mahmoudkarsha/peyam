import { createHmac, timingSafeEqual } from "node:crypto";
import { LINK_SECONDS } from "../file-storage.js";

export interface LinkOptions {
  /** The app's own endpoint for files: `https://api.example.com/v1/files`. */
  endpoint: string;
  /** `FILE_URL_SECRET`, at least 32 random characters. */
  secret: string;
}

/** What a link is for. A link to read can't be used to upload. */
export type LinkMethod = "GET" | "PUT";

/**
 * Signs and checks the app's own links, for `STORAGE=disk`. Everything in the link is part of the signature: the
 * method, the key, the end time and each setting. So the endpoint can trust what it reads from a valid link.
 */
export class SignedLinks {
  private readonly options: LinkOptions;

  constructor(options: LinkOptions) {
    this.options = options;
  }

  create(method: LinkMethod, key: string, settings: Record<string, string>): string {
    const expires = String(Math.floor(Date.now() / 1000) + LINK_SECONDS);
    const query = new URLSearchParams({ ...settings, expires });
    query.set("signature", this.sign(method, key, query));
    return `${this.options.endpoint}/${key}?${query}`;
  }

  /** The endpoint calls this before anything else, and answers 404 when it is false. */
  isValid(method: LinkMethod, key: string, query: URLSearchParams): boolean {
    const signed = new URLSearchParams(query);
    signed.delete("signature");
    const expected = Buffer.from(this.sign(method, key, signed));
    const actual = Buffer.from(query.get("signature") ?? "");
    return (
      expected.length === actual.length &&
      timingSafeEqual(expected, actual) &&
      Number(query.get("expires")) > Date.now() / 1000
    );
  }

  private sign(method: LinkMethod, key: string, query: URLSearchParams): string {
    return createHmac("sha256", this.options.secret)
      .update(JSON.stringify([method, key, [...query]]))
      .digest("base64url");
  }
}
