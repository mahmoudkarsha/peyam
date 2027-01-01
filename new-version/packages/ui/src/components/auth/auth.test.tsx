import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../../test/support/expect-accessible.ts";
import { show, showPage } from "../../../test/support/render.tsx";
import { AuthCard } from "./auth-card";
import { AuthLayout } from "./auth-layout";
import { BrandPanel } from "./brand-panel";
import { groupKey, normalizeDigits } from "./code.ts";
import { CodeForm } from "./code-form";
import { PasswordField } from "./password-field";
import { assessPassword } from "./password-strength.ts";
import { RecoveryCodes } from "./recovery-codes";
import { SetupKey } from "./setup-key";

describe("the frame of the login", () => {
  it("has the name, the menus and the card, and names the browser tab", async () => {
    showPage(
      <AuthLayout
        platformName="Acme"
        panel={
          <BrandPanel
            headline="Your team"
            text="Chat"
            points={["Private"]}
            footer="© 2026"
          />
        }
      >
        <AuthCard
          title="Sign in"
          description="Your account"
          footer="No account?"
        >
          form
        </AuthCard>
      </AuthLayout>,
    );

    expect(screen.getByRole("main")).toContainElement(
      screen.getByRole("heading", { level: 1, name: "Sign in" }),
    );
    expect(
      screen.getByRole("button", { name: "Language: English" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Change theme" })).toBeVisible();
    await waitFor(() => {
      expect(document.title).toBe("Sign in");
    });
    await expectAccessible();
  });
});

describe("the code of an authenticator app", () => {
  function setUp(error?: string) {
    const onCode = vi.fn();
    const { user } = show(
      <CodeForm
        label="Code"
        submitLabel="Confirm"
        isBusy={false}
        error={error}
        onCode={onCode}
      />,
    );
    const boxes = screen.getAllByRole<HTMLInputElement>("textbox");
    return {
      user,
      onCode,
      boxes,
      code: () => boxes.map((b) => b.value).join(""),
    };
  }

  it("goes from box to box and is sent with the last digit", async () => {
    const { user, onCode, boxes } = setUp();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled();

    await user.type(boxes[0] as Element, "1");
    expect(boxes[1]).toHaveFocus();
    await user.keyboard("23456");

    expect(onCode).toHaveBeenCalledExactlyOnceWith("123456");
    await expectAccessible();
  });

  it("can be pasted, also with a space or in Arabic digits", async () => {
    const { user, onCode, boxes } = setUp();
    await user.click(boxes[0] as Element);
    await user.paste("١٢٣ ٤٥٦");
    expect(onCode).toHaveBeenCalledWith("123456");
  });

  it("is filled in by a phone that writes it into one box", () => {
    const { onCode, boxes } = setUp();
    fireEvent.change(boxes[0] as Element, { target: { value: "654321" } });
    expect(onCode).toHaveBeenCalledWith("654321");
  });

  it("is corrected with Backspace and the arrows", async () => {
    const { user, boxes, code } = setUp();
    await user.type(boxes[0] as Element, "123");
    await user.keyboard("{Backspace}");
    expect(code()).toBe("12");
    expect(boxes[2]).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}9");
    expect(code()).toBe("92");
    await user.keyboard("{ArrowRight}x");
    expect(code()).toBe("92");
  });

  it("puts a click behind the last digit into the first empty box", async () => {
    const { user, boxes } = setUp();
    await user.click(boxes[4] as Element);
    expect(boxes[0]).toHaveFocus();
  });

  it("shows why it was refused until another one is typed", async () => {
    const { user, boxes } = setUp("This code is wrong.");
    await user.type(boxes[0] as Element, "123456");
    expect(screen.getByText("This code is wrong.")).toBeVisible();
    expect(boxes[0]).toBeInvalid();
    await expectAccessible();

    await user.keyboard("{Backspace}");
    expect(screen.queryByText("This code is wrong.")).not.toBeInTheDocument();
  });

  it("reads digits of every keyboard", () => {
    expect(normalizeDigits("۱۲ 3-٤")).toBe("1234");
    expect(groupKey("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
  });
});

describe("a password", () => {
  function Example({ isNew = false }: { isNew?: boolean }) {
    const form = useForm({ defaultValues: { password: "" } });
    return (
      <form>
        <PasswordField
          form={form}
          name="password"
          label="Password"
          kind={isNew ? "new" : "current"}
          {...(isNew ? { strength: { email: "ada@example.test" } } : {})}
        />
      </form>
    );
  }

  it("is hidden until somebody wants to see it", async () => {
    const { user } = show(<Example />);
    const field = screen.getByLabelText("Password");
    expect(field).toHaveAttribute("type", "password");
    expect(field).toHaveAttribute("autocomplete", "current-password");

    await user.click(screen.getByRole("button", { name: "Show the password" }));

    expect(field).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide the password" }),
    ).toBeVisible();
    await expectAccessible();
  });

  it("says how good a new one is", async () => {
    const { user } = show(<Example isNew />);
    expect(screen.getByText("At least 12 characters")).toBeVisible();
    await user.type(screen.getByLabelText("Password"), "short");
    expect(screen.getByText(/Too short/)).toBeVisible();
  });

  it.each([
    ["", "empty"],
    ["short", "tooShort"],
    ["ada@example.test", "isEmail"],
    ["only small letters", "fair"],
    ["small letters1", "strong"],
    ["Small Letters 1!", "veryStrong"],
  ])("%j is %s", (password, strength) => {
    expect(assessPassword(password, "Ada@example.test ")).toBe(strength);
  });
});

describe("what the second step gives", () => {
  it("shows the key as a picture, a text and a link", async () => {
    show(
      <SetupKey uri="otpauth://totp/Acme:ada?secret=ABCDEFGH&issuer=Acme" />,
    );
    expect(screen.getByText("ABCD EFGH")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open in your authenticator app" }),
    ).toHaveAttribute("href", expect.stringMatching(/^otpauth:/));
    await expectAccessible();
  });

  it("copies all recovery codes, one in a line", async () => {
    function Example() {
      const [codes] = useState(["aaaaa-11111", "bbbbb-22222"]);
      return <RecoveryCodes codes={codes} />;
    }
    const { user } = show(<Example />);
    await expectAccessible();

    await user.click(screen.getByRole("button", { name: "Copy all" }));

    expect(await navigator.clipboard.readText()).toBe(
      "aaaaa-11111\nbbbbb-22222",
    );
  });
});
