import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show } from "../../test/support/render.tsx";
import { Checkbox } from "./checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { Label } from "./label";
import { RadioGroup, RadioGroupItem } from "./radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Switch } from "./switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

const KINDS = { web: "Website", file: "Files" };

describe("choosing with the keyboard", () => {
  it("toggles a checkbox and a switch with Space, named by their labels", async () => {
    const { user } = show(
      <>
        <Label>
          <Checkbox /> Active
        </Label>
        <Label>
          <Switch /> Public
        </Label>
      </>,
    );

    await user.tab();
    await user.keyboard(" ");
    await user.tab();
    await user.keyboard(" ");

    expect(screen.getByRole("checkbox", { name: "Active" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Public" })).toBeChecked();
    await expectAccessible();
  });

  it("moves through radio buttons with the arrows", async () => {
    const { user } = show(
      <RadioGroup aria-label="Kind" defaultValue="web">
        <Label>
          <RadioGroupItem value="web" /> Website
        </Label>
        <Label>
          <RadioGroupItem value="file" /> Files
        </Label>
      </RadioGroup>,
    );

    await user.tab();
    await user.keyboard("{ArrowDown}");

    expect(screen.getByRole("radio", { name: "Files" })).toBeChecked();
    await expectAccessible();
  });

  it("changes the tab with the arrows", async () => {
    const { user } = show(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">Runs</TabsTrigger>
          <TabsTrigger value="b">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="a">All runs</TabsContent>
        <TabsContent value="b">All settings</TabsContent>
      </Tabs>,
    );

    await user.tab();
    await user.keyboard("{ArrowRight}{Enter}");

    // By its name: while the tabs change, the old one is still there for a moment.
    const settings = await screen.findByRole("tabpanel", { name: "Settings" });
    expect(settings).toHaveTextContent("All settings");
    await expectAccessible();
  });

  it("picks from a select, which shows the label of the value", async () => {
    const onChange = vi.fn();
    const { user } = show(
      <Select items={KINDS} defaultValue="web" onValueChange={onChange}>
        <SelectTrigger aria-label="Kind">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="web">Website</SelectItem>
          <SelectItem value="file">Files</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox", { name: "Kind" });
    expect(trigger).toHaveTextContent("Website");

    await user.tab();
    await user.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}{Enter}");

    await waitFor(() => {
      expect(trigger).toHaveTextContent("Files");
    });
    expect(onChange).toHaveBeenCalledWith("file", expect.anything());
  });

  it("uses a menu and its submenu with the keyboard", async () => {
    const onRename = vi.fn();
    const { user } = show(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Key</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem onClick={onRename}>Rename</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    await user.tab();
    await user.keyboard("{Enter}");
    await screen.findByRole("menuitem", { name: "More" });
    await user.keyboard("{ArrowRight}");
    await screen.findByRole("menuitem", { name: "Rename" });
    await user.keyboard("{Enter}");

    expect(onRename).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Actions" })).toHaveFocus();
    });
  });
});
