// One person's requests to the old API: a browser keeps cookies, a phone sends a token.
import { randomInt, randomUUID } from "node:crypto";
import { request } from "node:http";
import { refusal } from "./refusals.ts";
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

/** One signed-in (or anonymous) client of the old API. */
export class Session {
  readonly cookies = new Map<string, string>();
  token = "";
  /**
   * Every person has a computer of their own. The old version counts its limits by this address, which its proxy
   * writes; without one, all people of all tests would share the 30 looks at invitations of one minute.
   */
  readonly address = `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(randomInt(1, 255))}`;

  readonly base: string;
  readonly device: "browser" | "phone";

  constructor(base: string, device: "browser" | "phone" = "browser") {
    this.base = base;
    this.device = device;
  }

  /** The headers that say who asks. */
  credentials(): Record<string, string> {
    const headers: Record<string, string> = { "x-forwarded-for": this.address };
    if (this.device === "phone") {
      if (this.token !== "") headers["authorization"] = `Bearer ${this.token}`;
      return headers;
    }
    headers["origin"] = ORIGIN;
    const cookie = [...this.cookies]
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
    if (cookie !== "") headers["cookie"] = cookie;
    return headers;
  }

  raw(method: string, path: string, extra: Extra = {}): Promise<Raw> {
    const body =
      extra.json === undefined
        ? extra.body
        : Buffer.from(JSON.stringify(extra.json));
    const headers: Record<string, string> = {
      ...this.credentials(),
      ...extra.headers,
    };
    if (extra.json !== undefined) headers["content-type"] = "application/json";
    if (body !== undefined) headers["content-length"] = String(body.length);
    return new Promise((resolve, reject) => {
      const sent = request(this.base + path, { method, headers }, (answer) => {
        const parts: Buffer[] = [];
        answer.on("data", (part: Buffer) => parts.push(part));
        answer.on("end", () => {
          this.#keep(answer.headers);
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

  /** The answer of a request that must work. */
  async call<T>(method: string, path: string, json?: unknown): Promise<T> {
    const answer = await this.raw(
      method,
      path,
      json === undefined ? {} : { json },
    );
    const text = answer.body.toString("utf8");
    if (answer.status >= 300) throw refusal(answer.status, parse(text));
    return parse(text) as T;
  }

  async upload<T>(path: string, name: string, content: Buffer): Promise<T> {
    const boundary = `----same-as-before-${randomUUID()}`;
    const head =
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\n` +
      `Content-Type: application/octet-stream\r\n\r\n`;
    const body = Buffer.concat([
      Buffer.from(head),
      content,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const headers = {
      "content-type": `multipart/form-data; boundary=${boundary}`,
    };
    const answer = await this.raw("POST", path, { headers, body });
    const text = answer.body.toString("utf8");
    if (answer.status >= 300) throw refusal(answer.status, parse(text));
    return parse(text) as T;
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

function parse(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
