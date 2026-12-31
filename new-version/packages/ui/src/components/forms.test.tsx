import { screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { showWithRouter } from "../../test/support/render.tsx";
import { ButtonLink } from "./button-link";
import { FormFooter } from "./form-footer";
import { LeaveWarning } from "./leave-warning";
import { TextField } from "./text-field";

function KeyForm({ onSave }: { onSave: (name: string) => void }) {
  const form = useForm({ defaultValues: { name: "" } });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(({ name }) => {
          onSave(name);
        })(event);
      }}
    >
      <TextField
        form={{
          ...form,
          register: (name) => form.register(name, { required: "REQUIRED" }),
        }}
        name="name"
        label="Name"
        hint="Only you see it."
      />
      <FormFooter control={form.control} submitLabel="Create key" />
      <ButtonLink to="/elsewhere">Cancel</ButtonLink>
    </form>
  );
}

describe("a form", () => {
  it("connects the label, the hint and the error to the input", async () => {
    const onSave = vi.fn();
    const { user } = showWithRouter(<KeyForm onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Create key" }));

    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAccessibleDescription("Fill this in Only you see it.");
    expect(input).toBeInvalid();
    expect(input).toHaveFocus();
    expect(onSave).not.toHaveBeenCalled();
    await expectAccessible();
  });

  it("is sent with Enter", async () => {
    const onSave = vi.fn();
    const { user } = showWithRouter(<KeyForm onSave={onSave} />);

    await user.type(screen.getByRole("textbox"), "CI{Enter}");

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("CI");
    });
  });

  it("warns before what was typed is lost", async () => {
    const { user, router } = showWithRouter(<KeyForm onSave={vi.fn()} />);

    await user.type(screen.getByRole("textbox"), "CI");
    await user.click(screen.getByRole("link", { name: "Cancel" }));
    await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    await expectAccessible();
    await user.click(screen.getByRole("button", { name: "Leave" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/elsewhere");
    });
  });

  it("without changes doesn't silence another warning of the page", async () => {
    const { user, router } = showWithRouter(
      <>
        <LeaveWarning when />
        <KeyForm onSave={vi.fn()} />
      </>,
    );

    await user.click(screen.getByRole("link", { name: "Cancel" }));

    await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    expect(router.state.location.pathname).toBe("/");
  });

  it.each(["the Escape key", "the button"])(
    "stays on the page with %s, and asks again the next time",
    async (way) => {
      const { user, router } = showWithRouter(<KeyForm onSave={vi.fn()} />);
      await user.type(screen.getByRole("textbox"), "CI");

      for (let time = 0; time < 2; time += 1) {
        await user.click(screen.getByRole("link", { name: "Cancel" }));
        await screen.findByRole("alertdialog");
        if (way === "the button")
          await user.click(screen.getByRole("button", { name: "Stay" }));
        else await user.keyboard("{Escape}");
        await waitFor(() => {
          expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        });
      }

      expect(router.state.location.pathname).toBe("/");
      expect(screen.getByRole("textbox")).toHaveValue("CI");
    },
  );
});
