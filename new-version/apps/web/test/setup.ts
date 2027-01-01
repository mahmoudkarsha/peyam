import "./support/config";
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import i18next from "i18next";
import { afterAll, afterEach } from "vitest";
import "../src/app/i18n";
import { localStore } from "../src/shared/live/local-store";
import { server } from "./support/server";

// jsdom doesn't draw: what the components ask the browser about sizes and scrolling is missing.
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= Observer;
window.scrollTo = () => {};
window.matchMedia = (query: string) =>
  ({
    // Follows window.innerWidth, so that a test can be a phone.
    matches: Number(/max-width: (\d+)px/.exec(query)?.[1]) >= window.innerWidth,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList;
Element.prototype.scrollIntoView = () => {};
Element.prototype.getAnimations = () => [];
// The first test of a file also loads the code of its page, which takes seconds on a busy computer.
configure({ asyncUtilTimeout: 12_000 });
server.listen({ onUnhandledFrame: "error" });

afterEach(async () => {
  cleanup();
  await localStore.wipe();
  server.resetHandlers();
  localStorage.clear();
  await i18next.changeLanguage("en");
});
afterAll(() => {
  server.close();
});
