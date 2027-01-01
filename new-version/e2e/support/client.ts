import type { APIRequestContext, APIResponse } from "@playwright/test";

/** What a test only needs to have, asked of the API as one person. */
export class Client {
  constructor(
    /** The requests of a browser have its cookies, so the login counts for its pages too. */
    private readonly request: APIRequestContext,
    /** Where the API is. */
    private readonly api: string,
    /** The web app that asks. */
    private readonly origin: string,
  ) {}

  /** The answer, whatever it is. */
  async send(
    method: string,
    path: string,
    data?: unknown,
  ): Promise<APIResponse> {
    const type = method === "PATCH" ? "merge-patch+json" : "json";
    return this.request.fetch(this.api + path, {
      method,
      headers: {
        origin: this.origin,
        ...(data === undefined
          ? {}
          : { "content-type": `application/${type}` }),
      },
      ...(data === undefined ? {} : { data: JSON.stringify(data) }),
      maxRedirects: 0,
    });
  }

  /** The content of an answer that has to be a good one. */
  async call<T>(method: string, path: string, data?: unknown): Promise<T> {
    const answer = await this.send(method, path, data);
    const text = await answer.text();
    if (!answer.ok())
      throw new Error(`${method} ${path}: ${String(answer.status())} ${text}`);
    return (text === "" ? undefined : JSON.parse(text)) as T;
  }

  /** Uploads a text file for a message, and gives its ID. */
  async upload(name: string, content: string): Promise<string> {
    const answer = await this.request.post(`${this.api}/v1/files`, {
      headers: { origin: this.origin },
      multipart: {
        purpose: "MESSAGE",
        file: { name, mimeType: "text/plain", buffer: Buffer.from(content) },
      },
    });
    if (!answer.ok()) throw new Error(`${name}: ${await answer.text()}`);
    return ((await answer.json()) as { id: string }).id;
  }

  /** Signs in with the password alone. */
  async signIn(email: string, password: string): Promise<void> {
    await this.call("POST", "/api/auth/sign-in/email", { email, password });
  }

  /** Signs in with a password that somebody else made, chooses an own one, and works in the organization. */
  async signInFirst(
    { email, password }: { email: string; password: string },
    temporaryPassword: string,
    organizationId: string,
  ): Promise<void> {
    await this.signIn(email, temporaryPassword);
    await this.call("POST", "/api/auth/change-password", {
      currentPassword: temporaryPassword,
      newPassword: password,
      revokeOtherSessions: true,
    });
    await this.call("POST", "/api/auth/organization/set-active", {
      organizationId,
    });
  }
}
