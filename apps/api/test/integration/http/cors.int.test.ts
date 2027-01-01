import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { OverloadWatcher } from "@/shared/running/overload/overload-watcher.js";
import { RequestGate } from "@/shared/running/requests/request-gate.js";
import { startApp, type TestApp } from "../../support/app.js";
import { WEB } from "../../support/requests.js";

const STRANGE = "https://strange.example";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
  // As in `main.ts`: it stands before everything else, and sets its own headers.
  test.app.get(RequestGate).install(test.app.getHttpServer());
});
afterAll(async () => test.app.close());

/** What a browser learns about who may read the answer. */
const allowed = async (path: string, Origin: string) => {
  const answer = await test.stranger({ Origin }).post(path, {});
  const { headers } = answer as { headers: Record<string, string> };
  return {
    status: answer.status,
    origin: headers["access-control-allow-origin"],
    withCookies: headers["access-control-allow-credentials"],
    exposed: headers["access-control-expose-headers"],
  };
};

describe("an answer", () => {
  it("is only for our own web apps, with cookies", async () => {
    expect(await allowed("/v1/notes", WEB)).toMatchObject({
      origin: WEB,
      withCookies: "true",
      exposed: "Retry-After,Location",
    });
    expect(await allowed("/v1/notes", STRANGE)).toMatchObject({
      origin: undefined,
    });
  });

  it("is so too when there is too much load", async () => {
    const busy = vi
      .spyOn(test.app.get(OverloadWatcher), "refusesRequest")
      .mockReturnValue(true);

    const own = await allowed("/v1/notes", WEB);
    const strange = await allowed("/v1/notes", STRANGE);
    busy.mockRestore();

    expect(own).toMatchObject({
      status: 503,
      origin: WEB,
      withCookies: "true",
    });
    expect(strange).toMatchObject({ status: 503, origin: undefined });
  });

  it("lets our web apps send the token of an invitation", async () => {
    const browser = test.stranger({
      Origin: WEB,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,x-invite-token",
    });

    const answer = await browser.options("/api/auth/sign-up/email");

    expect(answer.status).toBe(204);
    expect(answer.get("access-control-allow-headers")).toContain(
      "x-invite-token",
    );
  });
});
