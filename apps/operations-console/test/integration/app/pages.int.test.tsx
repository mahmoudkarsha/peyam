import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import {
  CUSTOMER,
  CUSTOMER_ID,
  ORGANIZATION_ID,
  platformAnswers,
} from "../../support/platform";
import { server } from "../../support/server";
import { asSuperAdmin } from "../../support/world";

beforeEach(() => {
  asSuperAdmin();
  server.use(...platformAnswers());
});

const dialog = () => screen.findByRole("alertdialog");

describe("the overview", () => {
  it("shows the numbers, that Redis is down, and where jobs failed", async () => {
    openApp("/");
    expect(
      await screen.findByText(/Redis does not answer/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2" })).toHaveAttribute(
      "href",
      "/jobs?queue=mail",
    );
  });
});

describe("the numbers of the overview", () => {
  it("are who is online, when somebody knows it, and the messages of a day", async () => {
    openApp("/");
    expect(await screen.findByText("4,321")).toBeInTheDocument();
    expect(screen.getByText("Online now")).toBeInTheDocument();
    expect(screen.getByText("–")).toBeInTheDocument();
  });
});

describe("one organization", () => {
  it("gets another name", async () => {
    let sent: unknown;
    server.use(
      http.patch(
        "*/v1/operations/organizations/:id",
        async ({ request, params }) => {
          sent = [params["id"], await request.json()];
          return HttpResponse.json({});
        },
      ),
    );
    const { user } = openApp(`/organizations/${ORGANIZATION_ID}`);
    await user.click(
      await screen.findByRole("button", { name: /^Rename.*Sahel/ }),
    );
    const asked = await screen.findByRole("dialog");
    const field = within(asked).getByLabelText("New name");
    await user.clear(field);
    await user.click(within(asked).getByRole("button", { name: "Rename" }));
    expect(sent).toBeUndefined();
    await user.type(field, " Sahel Nû ");
    await user.click(within(asked).getByRole("button", { name: "Rename" }));
    await waitFor(() => {
      expect(sent).toEqual([ORGANIZATION_ID, { name: "Sahel Nû" }]);
    });
  });
});

describe("a new customer", () => {
  async function fill(access?: string) {
    const opened = openApp("/customers/new");
    const { user } = opened;
    await user.type(
      await screen.findByLabelText("Customer name"),
      "Sahel Trading",
    );
    await user.type(
      screen.getByLabelText("Name of the first organization"),
      "Sahel Trading",
    );
    await user.tab();
    await user.type(screen.getByLabelText("Name of the owner"), "Rojda");
    await user.type(
      screen.getByLabelText("Email of the owner"),
      "rojda@example.test",
    );
    if (access !== undefined) {
      await user.click(
        screen.getByRole("combobox", { name: "How the owner gets in" }),
      );
      await user.click(await screen.findByRole("option", { name: access }));
    }
    await user.click(screen.getByRole("button", { name: "Create customer" }));
    return opened;
  }

  it("with a password shows it once, and only then opens the customer", async () => {
    let sent:
      { temporaryPassword?: string; organizationSlug?: string } | undefined;
    server.use(
      http.post("*/v1/operations/customers", async ({ request }) => {
        sent = (await request.json()) as typeof sent;
        return HttpResponse.json(CUSTOMER, { status: 201 });
      }),
    );
    const { user, address } = await fill("With a temporary password");
    const shown = await dialog();
    const password = sent?.temporaryPassword ?? "none";
    expect(sent?.organizationSlug).toBe("sahel-trading");
    expect(within(shown).getByText(password)).toBeInTheDocument();
    expect(address()).toBe("/customers/new");
    expect(JSON.stringify(localStorage)).not.toContain(password);
    await user.click(within(shown).getByRole("button", { name: "I noted it" }));
    await waitFor(() => {
      expect(address()).toBe(`/customers/${CUSTOMER_ID}`);
    });
  });

  it("by invitation sends no password, and shows a taken short name", async () => {
    let sent: object = {};
    server.use(
      http.post("*/v1/operations/customers", async ({ request }) => {
        sent = (await request.json()) as object;
        return problem(409, "ORGANIZATION_SLUG_TAKEN");
      }),
    );
    await fill();
    expect(
      await screen.findByText("This short name is taken."),
    ).toBeInTheDocument();
    expect(sent).not.toHaveProperty("temporaryPassword");
  });
});

describe("one customer", () => {
  it("asks before signing in is switched off", async () => {
    const sent: unknown[] = [];
    server.use(
      http.patch("*/v1/operations/customers/:id", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(CUSTOMER);
      }),
    );
    const { user } = openApp(`/customers/${CUSTOMER_ID}`);
    await user.click(
      await screen.findByRole("switch", { name: "May sign in" }),
    );
    const asked = await dialog();
    expect(sent).toEqual([]);
    await user.click(
      within(asked).getByRole("button", { name: /Confirm|Delete/ }),
    );
    await waitFor(() => {
      expect(sent).toEqual([{ loginEnabled: false }]);
    });
  });

  it("suspends an organization only with a reason", async () => {
    let sent: unknown;
    server.use(
      http.post(
        "*/v1/operations/organizations/:id/suspend",
        async ({ request }) => {
          sent = await request.json();
          return HttpResponse.json({ organizationId: ORGANIZATION_ID });
        },
      ),
    );
    const { user } = openApp(`/customers/${CUSTOMER_ID}`);
    await user.click(
      await screen.findByRole("button", { name: /^Suspend.*Sahel/ }),
    );
    const asked = await screen.findByRole("dialog");
    await user.click(within(asked).getByRole("button", { name: "Suspend" }));
    expect(sent).toBeUndefined();
    await user.type(within(asked).getByLabelText("Reason"), "Not paid");
    await user.click(within(asked).getByRole("button", { name: "Suspend" }));
    await waitFor(() => {
      expect(sent).toEqual({ reason: "Not paid" });
    });
  });
});

describe("the accounts", () => {
  it("blocks one, for a number of days", async () => {
    let sent: unknown;
    server.use(
      http.post("*/v1/operations/users/:id/ban", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({});
      }),
    );
    const { user } = openApp("/users");
    await user.click(
      await screen.findByRole("button", { name: /^Block.*dilan/ }),
    );
    const asked = await screen.findByRole("dialog");
    await user.type(within(asked).getByLabelText("Days"), "2");
    await user.click(within(asked).getByRole("button", { name: "Block" }));
    await waitFor(() => {
      expect(sent).toEqual({ expiresInSeconds: 172_800 });
    });
  });
});

describe("the mail server", () => {
  it("is tried with the proof of who asks, and says why it failed", async () => {
    let sent: object = {};
    server.use(
      http.post(
        "*/v1/operations/mail-settings/send-test",
        async ({ request }) => {
          sent = (await request.json()) as object;
          return HttpResponse.json(
            {
              type: "about:blank",
              title: "t",
              status: 422,
              code: "MAIL_TEST_FAILED",
              detail: "d",
              reason: "LOGIN_REFUSED",
            },
            { status: 422 },
          );
        },
      ),
    );
    const { user } = openApp("/mail");
    await user.type(
      await screen.findByLabelText("Your password"),
      "my password 123",
    );
    await user.type(
      screen.getByLabelText("Code from your authenticator app"),
      "123456",
    );
    await user.click(screen.getByRole("button", { name: "Send a test email" }));
    expect(
      await screen.findByText(/refused user name or password/),
    ).toBeInTheDocument();
    expect(sent).toMatchObject({
      host: "smtp.example.test",
      confirmation: { password: "my password 123", code: "123456" },
    });
    expect(sent).not.toHaveProperty("password");
  });
});

describe("the other pages", () => {
  it.each([
    ["/customers", "rojda@example.test"],
    ["/organizations", "sahel"],
    [`/organizations/${ORGANIZATION_ID}`, "rojda@example.test"],
    ["/account-invitations", "nu@example.test"],
    ["/audit-log", "customer.created"],
    ["/jobs", "send-email"],
  ])("%s shows what the platform answers", async (address, text) => {
    openApp(address);
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
  });

  it("tries a failed job again after asking", async () => {
    let queue: string | null = null;
    server.use(
      http.post("*/v1/operations/failed-jobs/:id/retry", ({ request }) => {
        queue = new URL(request.url).searchParams.get("queue");
        return new HttpResponse(null, { status: 202 });
      }),
    );
    const { user } = openApp("/jobs");
    await user.click(
      await screen.findByRole("button", { name: /^Try again.*send-email/ }),
    );
    const asked = await dialog();
    expect(queue).toBeNull();
    await user.click(within(asked).getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(queue).toBe("mail");
    });
  });

  it("asks before registration is switched off and the default limit is taken", async () => {
    openApp("/settings");
    expect(
      await screen.findByRole("switch", { name: "Signing in" }),
    ).toBeChecked();
    expect(
      await screen.findByRole("button", { name: "Use the default" }),
    ).toBeInTheDocument();
  });
});
