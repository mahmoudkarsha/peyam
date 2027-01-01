import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setWindowWidth } from "../../test/support/device.ts";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { showPage } from "../../test/support/render.tsx";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "./sidebar";

const app = () =>
  showPage(
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>Peyam</SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Build</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive
                    tooltip="Chats"
                    render={<a href="/chats">Chats</a>}
                  />
                  <SidebarMenuBadge>2</SidebarMenuBadge>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>v3</SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <SidebarTrigger />
        <h1>Chats</h1>
      </SidebarInset>
    </SidebarProvider>,
  );

const sidebar = () => document.querySelector("[data-slot=sidebar]");

describe("Sidebar", () => {
  it("marks the open page and folds with the button and Ctrl+B", async () => {
    const { user } = app();
    expect(screen.getByRole("link", { name: "Chats" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(
      screen.getAllByRole("button", { name: "Toggle sidebar" })[1] as Element,
    );
    expect(sidebar()).toHaveAttribute("data-state", "collapsed");
    await user.keyboard("{Control>}b{/Control}");

    expect(sidebar()).toHaveAttribute("data-state", "expanded");
    await expectAccessible();
  });

  it("is a dialog on a phone that closes with Escape", async () => {
    const { user } = app();
    act(() => {
      setWindowWidth(400);
    });
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await user.keyboard("{Control>}b{/Control}");
    await screen.findByRole("dialog", { name: "Menu" });
    await expectAccessible();
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
