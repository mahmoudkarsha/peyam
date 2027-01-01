import { screen, waitFor } from "@testing-library/react";
import { TrashIcon } from "lucide-react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { show } from "../../test/support/render.tsx";
import { Button } from "../primitives/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "../primitives/dialog";
import { ButtonLink } from "./button-link";

describe("a button with only an icon", () => {
  it("says what it does when the keyboard reaches it", async () => {
    const { user } = show(
      <Button size="icon" aria-label="Delete">
        <TrashIcon aria-hidden />
      </Button>,
    );
    expect(screen.queryByText("Delete")).not.toBeInTheDocument();

    await user.tab();

    expect(await screen.findByText("Delete")).toBeInTheDocument();
  });

  it("says more when it is given more, and does the same as a link", async () => {
    const { user } = show(
      <MemoryRouter>
        <Button size="icon" aria-label="Call" tooltip="Call · recorded">
          <TrashIcon aria-hidden />
        </Button>
        <ButtonLink size="icon" aria-label="Back" to="/">
          <TrashIcon aria-hidden />
        </ButtonLink>
      </MemoryRouter>,
    );
    await user.tab();
    expect(await screen.findByText("Call · recorded")).toBeInTheDocument();
    await user.tab();
    expect(await screen.findByText("Back")).toBeInTheDocument();
  });

  /** A dialog that was opened with the keyboard, with these buttons before its close button. */
  async function openDialog(buttons?: ReactNode) {
    const { user } = show(
      <Dialog>
        <DialogTrigger render={<Button />}>Open</DialogTrigger>
        <DialogContent>
          <DialogTitle>Question</DialogTitle>
          {buttons}
        </DialogContent>
      </Dialog>,
    );
    await user.tab();
    await user.keyboard("{Enter}");
    await screen.findByRole("dialog");
    return user;
  }
  const closed = () =>
    waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

  it("stays closed for the focus that a dialog gives by itself", async () => {
    const user = await openDialog();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    });
    // Only the button's own name, no tooltip.
    expect(screen.getAllByText("Close")).toHaveLength(1);
    await user.keyboard("{Escape}");
    await closed();
  });

  it("never keeps Escape from the dialog around it", async () => {
    const user = await openDialog(<Button>Yes</Button>);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Yes" })).toHaveFocus();
    });
    await user.tab();
    await waitFor(() => {
      expect(screen.getAllByText("Close")).toHaveLength(2);
    });
    await user.keyboard("{Escape}");
    await closed();
  });
});
