import { screen } from "@testing-library/react";
import { Inbox } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show, showWithRouter } from "../../test/support/render.tsx";
import { EmptyState } from "./empty-state";
import { ErrorView } from "./error-view";
import { LoadError } from "./load-error";
import { LoadingView } from "./loading-view";
import { StatusBadge } from "./status-badge";

describe("the states of a page", () => {
  it("says what is empty and what to do", async () => {
    show(
      <EmptyState
        icon={Inbox}
        title="No keys yet"
        description="A key lets an app call the API."
        action={<button type="button">Create a key</button>}
      />,
    );

    expect(screen.getByText("No keys yet")).toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveTextContent("Create a key");
    await expectAccessible();
  });

  it("offers to try again when loading failed", async () => {
    const onRetry = vi.fn();
    const { user } = show(<LoadError error={new Error()} onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByRole("alert")).toHaveTextContent("couldn't be loaded");
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("says that we are busy", () => {
    const error = Object.assign(new Error(), { code: "OVERLOADED" });

    show(<LoadError error={error} onRetry={vi.fn()} />);

    expect(screen.getByRole("alert")).toHaveTextContent("very busy");
  });

  it("shows that something doesn't exist, with a way back", async () => {
    const error = Object.assign(new Error(), { status: 404 });

    showWithRouter(<LoadError error={error} onRetry={vi.fn()} />);

    expect(screen.getByRole("link")).toHaveTextContent("Go to the start page");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "There is nothing here",
    );
    await expectAccessible();
  });

  it("announces loading and a broken page", async () => {
    show(
      <>
        <LoadingView />
        <ErrorView />
      </>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    expect(screen.getByRole("alert")).toHaveTextContent("doesn't work");
    await expectAccessible();
  });

  it("names a state in words, not only by colour", () => {
    show(<StatusBadge label="Failed" tone="danger" />);

    expect(screen.getByText("Failed")).toBeInTheDocument();
  });
});
