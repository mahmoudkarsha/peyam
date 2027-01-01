import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

it("places a menu and its submenu on the screen, not on the page, so that opening them scrolls nothing", async () => {
  const user = userEvent.setup();
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Account</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Theme</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Dark</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>,
  );

  screen.getByRole("button", { name: "Account" }).focus();
  await user.keyboard("{Enter}");
  await screen.findByRole("menuitem", { name: "Theme" });
  await user.keyboard("{ArrowRight}");
  await screen.findByRole("menuitem", { name: "Dark" });

  const menus = screen.getAllByRole("menu");
  expect(menus).toHaveLength(2);
  for (const menu of menus)
    expect(menu.parentElement).toHaveStyle({ position: "fixed" });
});
