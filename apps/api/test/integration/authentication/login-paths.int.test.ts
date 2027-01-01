import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  type LoginPathAnswer,
  type LoginPathRequest,
  LoginPaths,
} from "@/shared/authentication/login-paths.js";
import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Member } from "../../support/people.js";
import { PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

class LimitError extends DomainError {
  constructor() {
    super(ErrorCode.CONCURRENT_CHANGE, "There are 3 already.");
  }

  override get extensions() {
    return { limit: 3 };
  }
}

const SWITCH = "/organization/set-active";

let test: TestApp;
let owner: Member;
const before = vi.fn<(request: LoginPathRequest) => Promise<undefined>>();
const after =
  vi.fn<
    (request: LoginPathRequest, answer: LoginPathAnswer) => Promise<void>
  >();
beforeAll(async () => {
  test = await startApp();
  owner = await test.people.member("owner");
  const paths = test.app.get(LoginPaths);
  paths.before(SWITCH, before);
  paths.after(SWITCH, after);
  paths.after("/sign-up/email", (_, { setCookie }) => {
    // Its own name: the profile feature sets a cookie of the same kind here.
    setCookie("same_browser", "proof", 60);
    return Promise.resolve();
  });
  paths.before("/verify-email", ({ cookie, query }) => {
    if (cookie("same_browser") === "proof") return Promise.resolve(undefined);
    const token = String(query["token"]);
    return Promise.resolve({ redirectTo: `${WEB}/reset?was=${token}` });
  });
});
afterAll(async () => test.app.close());

const switchTo = async (organizationId = owner.organizationId) =>
  owner.post(`/api/auth${SWITCH}`, { organizationId });

describe("a rule of a feature", () => {
  it("knows who asks for what, and hears of the answer", async () => {
    await switchTo();

    const id = owner.organizationId;
    expect(before.mock.lastCall?.[0]).toMatchObject({
      path: SWITCH,
      method: "POST",
      userId: owner.id,
      body: { organizationId: id },
    });
    expect(after.mock.lastCall?.[1]).toMatchObject({
      isOk: true,
      body: { id },
    });
  });

  it("hears that the library refused", async () => {
    await switchTo(randomUUID());

    expect(after.mock.lastCall?.[1]).toMatchObject({
      isOk: false,
      body: { code: expect.stringContaining("NOT") as string },
    });
  });

  it("refuses with its own code and fields", async () => {
    before.mockRejectedValueOnce(new LimitError());

    const answer = await switchTo();

    expect(answer.status).toBe(409);
    expect(answer.type).toBe("application/problem+json");
    expect(answer.body).toMatchObject({
      status: 409,
      code: "CONCURRENT_CHANGE",
      detail: "There are 3 already.",
      limit: 3,
    });
    expect(after).not.toHaveBeenCalled();
  });

  it("says how long to wait", async () => {
    before.mockRejectedValueOnce(new RateLimitedError(17));

    const answer = await switchTo();

    expect(answer.status).toBe(429);
    expect(answer.get("Retry-After")).toBe("17");
    expect(answer.body).toMatchObject({ code: "RATE_LIMITED" });
  });

  it("stops everything when it fails unexpectedly", async () => {
    before.mockRejectedValueOnce(new Error("password=secret"));

    const answer = await switchTo();

    expect(answer.status).toBe(500);
    expect(JSON.stringify(answer.body)).not.toContain("secret");
  });
});

it("can prove with a cookie that it is the same browser", async () => {
  const email = `${randomUUID()}@example.test`;
  const answer = await test
    .stranger({ Origin: WEB })
    .post("/api/auth/sign-up/email", {
      email,
      password: PASSWORD,
      name: "Mia",
    });
  const set = answer.get("Set-Cookie") ?? [];
  const cookie = set.find((one) => one.startsWith("same_browser="));
  const link = await vi.waitUntil(() => test.emails.linkFor(email), {
    timeout: 10_000,
  });
  const path = link.replace("http://api.test", "");

  const elsewhere = await test.stranger().get(path);
  const here = await test
    .stranger({ Cookie: set.map((one) => one.split(";")[0]).join("; ") })
    .get(path);

  expect(cookie).toMatch(/^same_browser=proof; Max-Age=60; .*HttpOnly/);
  expect(elsewhere.status).toBe(302);
  expect(elsewhere.get("Location")).toContain(`${WEB}/reset?was=ey`);
  expect(elsewhere.get("Set-Cookie")).toBeUndefined();
  expect((here.get("Set-Cookie") ?? []).join()).toContain("session_token=");
});
