import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show } from "../../test/support/render.tsx";
import { Button } from "../primitives/button";
import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog";

function open(props: Partial<ConfirmDialogProps> = {}) {
  const onConfirm = vi.fn();
  const view = show(
    <ConfirmDialog
      trigger={<Button>Delete</Button>}
      title="Delete the key?"
      description="Apps that use it stop working."
      onConfirm={onConfirm}
      {...props}
    />,
  );
  return { ...view, onConfirm };
}

const gone = () =>
  waitFor(() => {
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

describe("ConfirmDialog", () => {
  it("is opened, read and closed with the keyboard, and gives the focus back", async () => {
    const { user, onConfirm } = open();

    await user.tab();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete the key?",
    });
    expect(dialog).toHaveAccessibleDescription(
      "Apps that use it stop working.",
    );
    await expectAccessible();
    await user.keyboard("{Escape}");

    await gone();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("closes once the action has succeeded", async () => {
    const { user, onConfirm } = open();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Confirm" }));

    await gone();
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("stays open and busy until the action ends", async () => {
    let finish = () => {};
    const work = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const { user } = open({ onConfirm: () => work });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Confirm" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("button", { name: "Working…" })).toBeDisabled();
    finish();
    await gone();
  });

  it("stays open when the action fails", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error("no"));
    const { user } = open({ onConfirm, confirmLabel: "Revoke" });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Revoke" }));

    expect(await screen.findByRole("button", { name: "Revoke" })).toBeEnabled();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("waits until the text is typed", async () => {
    const { user } = open({ confirmText: "my-project" });
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("button", { name: "Confirm" });

    expect(confirm).toBeDisabled();
    await user.type(
      screen.getByRole("textbox", { name: /^Type .my-project. to confirm$/u }),
      "my-project",
    );

    expect(confirm).toBeEnabled();
  });
});
