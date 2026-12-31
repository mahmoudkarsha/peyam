import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show } from "../../test/support/render.tsx";
import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./dialog";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "./sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

const closed = (role: string) =>
  waitFor(() => {
    expect(screen.queryByRole(role)).not.toBeInTheDocument();
  });

const KINDS = {
  Dialog: {
    Root: Dialog,
    Trigger: DialogTrigger,
    Content: DialogContent,
    Title: DialogTitle,
    Description: DialogDescription,
  },
  Sheet: {
    Root: Sheet,
    Trigger: SheetTrigger,
    Content: SheetContent,
    Title: SheetTitle,
    Description: SheetDescription,
  },
};

describe.each(Object.entries(KINDS))("%s", (_name, parts) => {
  const { Root, Trigger, Content, Title, Description } = parts;

  it("takes the focus, closes with Escape and gives the focus back", async () => {
    const { user } = show(
      <Root>
        <Trigger render={<Button />}>Open</Trigger>
        <Content>
          <Title>New key</Title>
          <Description>Name it.</Description>
        </Content>
      </Root>,
    );

    await user.tab();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "New key" });
    await waitFor(() => {
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    });
    await expectAccessible();
    await user.keyboard("{Escape}");

    await closed("dialog");
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });
});

describe("Popover and Tooltip", () => {
  it("opens a popover with the keyboard and closes it with Escape", async () => {
    const { user } = show(
      <Popover>
        <PopoverTrigger render={<Button />}>Filter</PopoverTrigger>
        <PopoverContent aria-label="Filter">Only failed</PopoverContent>
      </Popover>,
    );

    await user.tab();
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Only failed")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await closed("dialog");
  });

  it("shows a tooltip when its button gets the focus", async () => {
    const { user } = show(
      <Tooltip>
        <TooltipTrigger render={<Button aria-label="Delete" />} />
        <TooltipContent>Delete the key</TooltipContent>
      </Tooltip>,
    );

    await user.tab();

    expect(await screen.findByText("Delete the key")).toBeInTheDocument();
  });
});
