import * as Sentry from "@sentry/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/shared/config/app-config", () => ({
  appConfig: {
    platformName: "Acme Chat",
    apiUrl: "http://api.test",
    environment: "test",
    glitchtipDsn: "http://key@errors.test/1",
  },
}));

afterEach(async () => {
  await Sentry.close();
  vi.unstubAllGlobals();
});

it("an error report says what was clicked, without the names and addresses on the page", async () => {
  const send = vi.fn<typeof fetch>(() => Promise.resolve(new Response("{}")));
  vi.stubGlobal("fetch", send);
  await import("@/app/observability");
  document.body.innerHTML = `<button id="actions" aria-label="Actions for https://hooks.test/private-1"
    title="private-2"></button>`;

  document.querySelector("button")?.click();
  history.pushState({}, "", "/reset-password?token=private-4");
  history.pushState({}, "", "/login");
  Sentry.captureException(new Error("Broken"));
  await Sentry.flush();

  const sent = send.mock.calls.map(([, init]) => init?.body as string).join();
  expect(sent).toContain("button#actions");
  expect(sent).toContain("/reset-password");
  expect(sent).not.toContain("private-");
});
