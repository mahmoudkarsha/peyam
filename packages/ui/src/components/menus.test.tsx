import { screen, waitFor } from "@testing-library/react";
import { ShieldAlertIcon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show } from "../../test/support/render.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "../primitives/dropdown-menu";
import { LanguageMenu } from "./language-menu";
import { LanguageRadioItems } from "./language-radio-items";
import { Wordmark } from "./logo";
import { Notice } from "./notice";
import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";
import { UserAvatar } from "./user-avatar";

describe("the language menu", () => {
  it("offers each language in its own words, and turns the page around for Arabic", async () => {
    const { user } = show(<LanguageMenu />);
    await user.click(screen.getByRole("button", { name: "Language: English" }));
    const names = await screen.findAllByRole("menuitemradio");
    expect(names.map((item) => item.textContent)).toEqual([
      "Kurdî",
      "العربية",
      "Türkçe",
      "English",
    ]);
    expect(names[3]).toBeChecked();
    await expectAccessible(screen.getByRole("menu"));

    await user.click(screen.getByRole("menuitemradio", { name: "العربية" }));

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute("dir", "rtl");
    });
    expect(localStorage.getItem("language")).toBe("ar");
  });

  it("tells who wants to keep the choice elsewhere", async () => {
    const onChoose = vi.fn();
    const { user } = show(
      <DropdownMenu>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <LanguageRadioItems onChoose={onChoose} />
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Kurdî" }),
    );
    expect(onChoose).toHaveBeenCalledWith("ku");
  });
});

it("changes the theme from a menu", async () => {
  const { user } = show(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Change theme" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
  expect(document.documentElement).toHaveClass("dark");
});

describe("an avatar", () => {
  it("has the initials, also of letters that aren't Latin", () => {
    show(
      <>
        <UserAvatar name="Rojda Aram" />
        <UserAvatar name="şîlan (HR)" />
        <UserAvatar name="ليلى حسن" shape="tile" size="lg" />
      </>,
    );
    expect(screen.getByText("RA")).toBeInTheDocument();
    expect(screen.getByText("ŞH")).toBeInTheDocument();
    expect(screen.getByText("لح")).toBeInTheDocument();
  });

  it("keeps its colour when the name changes, and says who is online", async () => {
    const { rerender, container } = show(
      <UserAvatar name="Ada" seed="u1" isOnline />,
    );
    const look = () =>
      container.querySelector("[data-slot=avatar-fallback]")?.className;
    const before = look();
    expect(screen.getByText("Online")).toBeInTheDocument();
    await expectAccessible();
    rerender(<UserAvatar name="Grace" seed="u1" />);
    expect(look()).toBe(before);
    expect(screen.queryByText("Online")).not.toBeInTheDocument();
  });
});

it("shows the platform's name beside the mark, and a notice with its action", async () => {
  show(
    <>
      <Wordmark name="Acme" size="lg" />
      <Notice
        icon={ShieldAlertIcon}
        tone="warning"
        action={<button type="button">Go</button>}
      >
        Something to know
      </Notice>
    </>,
  );
  expect(screen.getByText("Acme")).toBeVisible();
  expect(screen.getByRole("button", { name: "Go" })).toBeVisible();
  await expectAccessible();
});
