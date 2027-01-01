import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { problem } from "../../support/answers";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import {
  CUSTOMER,
  CUSTOMER_ID,
  PAYMENT,
  PLAN,
  platformAnswers,
} from "../../support/platform";
import { server } from "../../support/server";
import { asSuperAdmin } from "../../support/world";

beforeEach(() => {
  asSuperAdmin();
  server.use(...platformAnswers());
});

const alert = () => screen.findByRole("alertdialog");
const dialog = () => screen.findByRole("dialog");

describe("the plans", () => {
  it("says what a lower limit does before it is saved, and sends the version", async () => {
    let sent: unknown;
    server.use(
      http.patch("*/v1/operations/plans/:id", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(PLAN);
      }),
    );
    const { user } = openApp("/plans");
    await user.click(
      await screen.findByRole("button", { name: /^Change.*Team/ }),
    );
    const asked = await dialog();
    expect(
      within(asked).getByText(/counts at once for 2 customers/),
    ).toBeInTheDocument();
    await expectAccessible();
    const people = within(asked).getByLabelText("People");
    await user.clear(people);
    await user.type(people, "5");
    expect(
      within(asked).getByText(/lower limit deletes and hides nothing/),
    ).toBeInTheDocument();
    await user.click(within(asked).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(sent).toMatchObject({
        version: 3,
        limits: {
          members: 5,
          storageBytes: 10 * 1024 ** 3,
          recording: true,
        },
      });
    });
  });

  it("shows a taken name at the name", async () => {
    server.use(
      http.patch("*/v1/operations/plans/:id", () =>
        problem(409, "PLAN_NAME_TAKEN"),
      ),
    );
    const { user } = openApp("/plans");
    await user.click(
      await screen.findByRole("button", { name: /^Change.*Team/ }),
    );
    const asked = await dialog();
    await user.type(within(asked).getByLabelText("Name"), " two");
    await user.click(within(asked).getByRole("button", { name: "Save" }));
    expect(
      await within(asked).findByText("Another plan has this name."),
    ).toBeInTheDocument();
  });
});

describe("the plan and the payments of a customer", () => {
  it("records a payment with whole cents and a key against sending it twice", async () => {
    let sent: unknown;
    let key: string | null = null;
    server.use(
      http.post("*/v1/operations/payments", async ({ request }) => {
        key = request.headers.get("idempotency-key");
        sent = await request.json();
        return HttpResponse.json(PAYMENT, { status: 201 });
      }),
    );
    const { user } = openApp(`/customers/${CUSTOMER_ID}`);
    await user.click(
      await screen.findByRole("button", { name: "Record a payment" }),
    );
    const asked = await dialog();
    await user.type(within(asked).getByLabelText("Amount"), "19.99");
    await user.click(
      within(asked).getByRole("button", { name: "Record a payment" }),
    );
    await waitFor(() => {
      expect(sent).toMatchObject({
        customerId: CUSTOMER_ID,
        amountMinor: 1999,
        currency: "EUR",
      });
    });
    expect(key).toMatch(/.{8,}/);
  });

  it("takes the newest payment back only after asking, with why when somebody says it", async () => {
    let sent: unknown;
    server.use(
      http.post("*/v1/operations/payments/:id/cancel", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(PAYMENT);
      }),
    );
    const { user } = openApp(`/customers/${CUSTOMER_ID}`);
    await user.click(await screen.findByRole("button", { name: /^Take back/ }));
    const asked = await alert();
    await user.type(
      within(asked).getByRole("textbox", { name: /^Why it is taken back/ }),
      " Wrong customer ",
    );
    expect(sent).toBeUndefined();
    await user.click(within(asked).getByRole("button", { name: "Take back" }));
    await waitFor(() => {
      expect(sent).toEqual({ reason: "Wrong customer" });
    });
  });
});

describe("deleting a customer", () => {
  it("only with its name typed, which is sent along", async () => {
    let name: string | null = null;
    server.use(
      http.delete("*/v1/operations/customers/:id", ({ request }) => {
        name = new URL(request.url).searchParams.get("name");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = openApp(`/customers/${CUSTOMER_ID}`);
    await user.click(
      await screen.findByRole("button", { name: "Delete customer" }),
    );
    const asked = await alert();
    const confirm = within(asked).getByRole("button", {
      name: "Delete customer",
    });
    expect(confirm).toBeDisabled();
    await user.type(within(asked).getByRole("textbox"), "Sahel Trading");
    await expectAccessible();
    await user.click(confirm);
    await waitFor(() => {
      expect(name).toBe("Sahel Trading");
    });
  });

  it("shows when a deleted one is erased, offers nothing else, and brings it back", async () => {
    let restored = false;
    server.use(
      http.get("*/v1/operations/customers/:id", () =>
        HttpResponse.json({
          ...CUSTOMER,
          deletedAt: "2026-12-30T10:00:00Z",
          erasedFrom: "2027-01-29T10:00:00Z",
        }),
      ),
      http.post("*/v1/operations/customers/:id/restore", () => {
        restored = true;
        return HttpResponse.json(CUSTOMER);
      }),
    );
    const { user } = openApp(`/customers/${CUSTOMER_ID}`);
    expect(
      await screen.findByText(/29 Jan 2027|Jan 29, 2027/),
    ).toBeInTheDocument();
    for (const name of [
      "Record a payment",
      "Change the plan",
      "Delete customer",
    ])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Suspend/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bring back" }));
    await user.click(
      within(await alert()).getByRole("button", { name: "Bring back" }),
    );
    await waitFor(() => {
      expect(restored).toBe(true);
    });
  });
});

describe("a second step", () => {
  it("leads to the page that sets it up when the API asks for one, and signing out works there", async () => {
    server.use(
      http.get("*/v1/operations/plans", () =>
        problem(403, "SECOND_STEP_REQUIRED"),
      ),
    );
    const { address } = openApp("/plans");
    expect(
      await screen.findByRole("heading", { name: "Set up a second step" }),
    ).toBeInTheDocument();
    expect(address()).toBe("/second-step?redirect=%2Fplans");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });
});

it("lists every subscription and payment", async () => {
  const { router } = openApp("/subscriptions");
  expect(
    await screen.findByRole("link", { name: "Sahel Trading" }),
  ).toBeInTheDocument();
  await router.navigate("/payments");
  expect((await screen.findAllByText(/59\.97/)).length).toBeGreaterThan(0);
});
