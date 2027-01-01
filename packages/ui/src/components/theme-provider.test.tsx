import { act, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { setDeviceDark } from "../../test/support/device.ts";
import { show } from "../../test/support/render.tsx";
import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";

const NO_REGION = {
  rules: { region: { enabled: false }, "color-contrast": { enabled: false } },
};

const isDark = () => document.documentElement.classList.contains("dark");

const showToggle = () =>
  show(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );

describe("the theme", () => {
  it("follows the device until the user chooses", () => {
    showToggle();
    expect(isDark()).toBe(false);

    act(() => {
      setDeviceDark(true);
    });

    expect(isDark()).toBe(true);
  });

  it("is chosen with the keyboard, saved, and the menu closes", async () => {
    const { user } = showToggle();

    await user.tab();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    // Only the menu: it is drawn at the end of the page, outside every landmark, as all menus are.
    expect((await axe.run(menu, NO_REGION)).violations).toEqual([]);
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));

    expect(isDark()).toBe(true);
    expect(localStorage.getItem("theme")).toBe("dark");
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });

  it("removes the saved choice for the theme of the device", async () => {
    localStorage.setItem("theme", "dark");
    const { user } = showToggle();

    await user.click(screen.getByRole("button", { name: "Change theme" }));
    await user.click(
      await screen.findByRole("menuitemradio", { name: "System" }),
    );

    expect(localStorage.getItem("theme")).toBeNull();
    expect(isDark()).toBe(false);
  });

  it("works when the browser blocks storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { user } = showToggle();

    await user.click(screen.getByRole("button", { name: "Change theme" }));
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Dark" }),
    );

    expect(isDark()).toBe(true);
    vi.restoreAllMocks();
  });
});
