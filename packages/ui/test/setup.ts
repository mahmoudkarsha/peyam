import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import i18next from "i18next";
import { afterEach } from "vitest";
import { startI18n } from "../src/i18n/start-i18n.ts";
import { resetDevice } from "./support/device.ts";

startI18n({ texts: { ku: {}, ar: {}, tr: {}, en: {} }, platformName: "Acme" });

// jsdom doesn't draw: what the components ask the browser about sizes and scrolling is missing.
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= Observer;
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
Element.prototype.getAnimations = () => [];
resetDevice();

afterEach(async () => {
  cleanup();
  resetDevice();
  localStorage.clear();
  await i18next.changeLanguage("en");
});
