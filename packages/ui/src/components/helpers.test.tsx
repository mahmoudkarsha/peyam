import { renderHook, screen } from "@testing-library/react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { showWithRouter } from "../../test/support/render.tsx";
import { useAttempt } from "../hooks/use-attempt.ts";
import { ChoiceField } from "./choice-field";
import { FormDialog } from "./form-dialog";
import { PasswordDialog } from "./password-dialog";
import { TemporaryPasswordDialog } from "./temporary-password-dialog";

function Asking({
  onSave,
  onClose,
}: {
  onSave: (password: string) => void;
  onClose: () => void;
}) {
  const form = useForm({ defaultValues: { password: "" } });
  return (
    <PasswordDialog
      title="Turn it off"
      description="Confirm your password."
      passwordLabel="Password"
      submitLabel="Turn off"
      form={form}
      onSubmit={(event) => {
        void form.handleSubmit(({ password }) => {
          onSave(password);
        })(event);
      }}
      onClose={onClose}
    >
      <p>One more field</p>
    </PasswordDialog>
  );
}

function Picking({ onClose }: { onClose: () => void }) {
  const form = useForm({ defaultValues: { role: "a" } });
  return (
    <FormDialog title="Invite" description="By email." onClose={onClose}>
      <ChoiceField
        control={form.control}
        name="role"
        label="Role"
        choices={{ a: "Admin", m: "Member" }}
      />
    </FormDialog>
  );
}

describe("the dialogs that the apps share", () => {
  it("asks for a password, and closes with Escape", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    const { user } = showWithRouter(
      <Asking onSave={onSave} onClose={onClose} />,
    );
    await user.type(await screen.findByLabelText("Password"), "secret");
    await expectAccessible();
    await user.click(screen.getByRole("button", { name: "Turn off" }));
    expect(onSave).toHaveBeenCalledWith("secret");
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("offers a few values in a form dialog", async () => {
    const onClose = vi.fn();
    const { user } = showWithRouter(<Picking onClose={onClose} />);
    await user.click(await screen.findByRole("combobox", { name: "Role" }));
    await user.click(await screen.findByRole("option", { name: "Member" }));
    expect(screen.getByRole("combobox", { name: "Role" })).toHaveTextContent(
      "Member",
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows a temporary password until the button is pressed", async () => {
    const onClose = vi.fn();
    const { user } = showWithRouter(
      <TemporaryPasswordDialog
        email="a@example.test"
        password="abcd-efgh"
        onClose={onClose}
      />,
    );
    expect(await screen.findByText("abcd-efgh")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "I noted it" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("says how an action went", async () => {
    const success = vi.spyOn(toast, "success");
    const failure = vi.spyOn(toast, "error");
    const { result } = renderHook(() => useAttempt(() => "It failed"));
    await result.current(Promise.resolve(), "Done");
    expect(success).toHaveBeenCalledWith("Done");
    await expect(
      result.current(Promise.reject(new Error("no")), "Done"),
    ).rejects.toThrow("no");
    expect(failure).toHaveBeenCalledWith("It failed");
  });
});
