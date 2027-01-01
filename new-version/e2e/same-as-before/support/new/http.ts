// One person's requests to the new API: a browser keeps cookies, a phone sends a token.
import { randomInt, randomUUID } from "node:crypto";
import { request } from "node:http";
import { refusal, type Words } from "./refusals.ts";
import { ORIGIN } from "./settings.config.ts";

/** An answer as it arrived. */
export interface Raw {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}

/** What a request may carry besides its path. */
export interface Extra {
  headers?: Record<string, string>;
  json?: unknown;
  body?: Buffer;
}

/** A list of the new API, one page of it. */
export interface Page<T> {
  items: T[];
  nextCursor?: string;
}

/** One signed-in (or anonymous) client of the new API. */
export class Session {
  readonly cookies = new Map<string, string>();
  token = "";
  /**
   * Every person has a computer of their own. The API takes this address from a proxy in the same network, and the
   * tests stand where that proxy does. It must not be a private one: the API would take it for one more proxy. These
   * are the addresses that are kept for tests (RFC 2544).
   */
  readonly address = `198.${String(randomInt(18, 20))}.${String(randomInt(256))}.${String(randomInt(1, 255))}`;
  readonly base: string;
  readonly device: "browser" | "phone";
  readonly origin: string;

  constructor(
    base: string,
    device: "browser" | "phone" = "browser",
    origin = ORIGIN,
  ) {
    this.base = base;
    this.device = device;
    this.origin = origin;
  }

  /** The headers that say who asks, and in which language. */
  credentials(): Record<string, string> {
    const headers: Record<string, string> = {
      "x-forwarded-for": this.address,
      "accept-language": "ku",
    };
    if (this.device === "phone") {
      if (this.token !== "") headers["authorization"] = `Bearer ${this.token}`;
      return headers;
    }
    headers["origin"] = this.origin;
    const cookie = [...this.cookies]
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
    if (cookie !== "") headers["cookie"] = cookie;
    return headers;
  }

  async raw(method: string, path: string, extra: Extra = {}): Promise<Raw> {
    const answer = await ask(method, this.base + path, {
      ...extra,
      headers: { ...this.credentials(), ...extra.headers },
    });
    this.#keep(answer.headers);
    return answer;
  }

  /** The answer of a request that must work. `words` are codes that mean something of their own here. */
  async call<T>(
    method: string,
    path: string,
    json?: unknown,
    words: Words = {},
  ): Promise<T> {
    const headers: Record<string, string> =
      method === "PATCH"
        ? { "content-type": "application/merge-patch+json" }
        : {};
    const answer = await this.raw(
      method,
      path,
      json === undefined ? {} : { json, headers },
    );
    return read(answer, words) as T;
  }

  /** Everything in a list, page after page. */
  async all<T>(path: string, words: Words = {}): Promise<T[]> {
    const found: T[] = [];
    let cursor: string | undefined;
    do {
      const query = new URLSearchParams({ limit: "100" });
      if (cursor !== undefined) query.set("cursor", cursor);
      const page = await this.call<Page<T>>(
        "GET",
        `${path}${path.includes("?") ? "&" : "?"}${query.toString()}`,
        undefined,
        words,
      );
      found.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor !== undefined);
    return found;
  }

  async upload<T>(
    path: string,
    fields: Record<string, string>,
    file: { name: string; content: Buffer },
    words: Words,
  ): Promise<T> {
    const boundary = `----same-as-before-${randomUUID()}`;
    const texts = Object.entries(fields).map(
      ([name, value]) =>
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
    );
    const head =
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.name}"\r\n` +
      `Content-Type: application/octet-stream\r\n\r\n`;
    const body = Buffer.concat([
      Buffer.from(texts.join("") + head),
      file.content,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const headers = {
      "content-type": `multipart/form-data; boundary=${boundary}`,
    };
    return read(await this.raw("POST", path, { headers, body }), words) as T;
  }

  #keep(headers: Raw["headers"]): void {
    const token = headers["set-auth-token"];
    if (typeof token === "string") this.token = token;
    const cookies = headers["set-cookie"];
    for (const cookie of Array.isArray(cookies) ? cookies : []) {
      const [pair = ""] = cookie.split(";");
      const at = pair.indexOf("=");
      const value = pair.slice(at + 1);
      if (value === "" || /max-age=0/i.test(cookie))
        this.cookies.delete(pair.slice(0, at));
      else this.cookies.set(pair.slice(0, at), value);
    }
  }
}

/** Sends a request and waits for the whole answer. */
export function ask(
  method: string,
  url: string,
  extra: Extra = {},
): Promise<Raw> {
  const body =
    extra.json === undefined
      ? extra.body
      : Buffer.from(JSON.stringify(extra.json));
  const headers: Record<string, string> = { ...extra.headers };
  if (extra.json !== undefined) headers["content-type"] ??= "application/json";
  if (body !== undefined) headers["content-length"] = String(body.length);
  return new Promise((resolve, reject) => {
    const sent = request(url, { method, headers }, (answer) => {
      const parts: Buffer[] = [];
      answer.on("data", (part: Buffer) => parts.push(part));
      answer.on("error", reject);
      answer.on("end", () => {
        resolve({
          status: answer.statusCode ?? 0,
          headers: answer.headers,
          body: Buffer.concat(parts),
        });
      });
    });
    sent.on("error", reject);
    sent.end(body);
  });
}

function read(answer: Raw, words: Words): unknown {
  const body = parse(answer.body.toString("utf8"));
  if (answer.status >= 300) throw refusal(answer.status, body, words);
  return body;
}

function parse(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
