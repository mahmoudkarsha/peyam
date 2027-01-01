import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show } from "../../test/support/render.tsx";
import { CopyButton } from "./copy-button";

afterEach(() => {
  vi.useRealTimers();
});

describe("CopyButton", () => {
  it("copies with the keyboard and says so", async () => {
    const onCopied = vi.fn();
    const { user } = show(<CopyButton value="abc" onCopied={onCopied} />);

    await user.tab();
    await user.keyboard("{Enter}");

    expect(await navigator.clipboard.readText()).toBe("abc");
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
    expect(onCopied).toHaveBeenCalledOnce();
    await expectAccessible();
  });

  it("stops saying it after two seconds", async () => {
    const { user } = show(<CopyButton value="abc" label="Copy the ID" />);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user.setup({ advanceTimers: vi.advanceTimersByTimeAsync });

    await user.click(screen.getByRole("button", { name: "Copy the ID" }));
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("says nothing when the browser blocks the clipboard", async () => {
    const { user } = show(<CopyButton value="abc" />);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error());

    await user.click(screen.getByRole("button", { name: "Copy" }));

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
