import { expect } from "@playwright/test";
import { createCustomer, enterConsole, signIn } from "./support/console.ts";
import { newCustomerName } from "./support/offices.ts";
import { newPerson } from "./support/people.ts";
import { test } from "./support/test.ts";
import { CONSOLE } from "./stack.config.ts";

test("a new customer comes in with a temporary password, and chooses their own", async ({
  platform,
  visit,
}) => {
  const owner = newPerson("Rojda Owner");
  const { page: console } = await visit(platform.admin, { baseURL: CONSOLE });
  const { page } = await visit(owner);

  await enterConsole(console, platform.admin);
  const password = await createCustomer(console, newCustomerName(), owner);
  await page.goto("/");
  await signIn(page, owner.email, password);
  await page.getByLabel("Temporary password").fill(password);
  await page.getByLabel("New password").fill(owner.password);
  await page.getByRole("button", { name: "Save password" }).click();

  await expect(page).toHaveURL(/\/chats$/);
  await expect(
    page.getByRole("heading", { name: "Chats", exact: true }),
  ).toBeVisible();
});

test("a deleted customer is closed at once, and open again when it is brought back", async ({
  platform,
  visit,
  office: { customer, member },
}) => {
  const { page } = member;
  const { page: console } = await visit(platform.admin, { baseURL: CONSOLE });
  await enterConsole(console, platform.admin);
  await page.goto("/chats");
  await expect(
    page.getByRole("heading", { name: "Chats", exact: true }),
  ).toBeVisible();

  await console.goto(`/customers/${customer.id}`);
  await console.getByRole("button", { name: "Delete customer" }).click();
  const question = console.getByRole("alertdialog");
  await question.getByRole("textbox").fill(customer.name);
  await question.getByRole("button", { name: "Delete customer" }).click();
  await expect(page).toHaveURL(/\/sign-in/);

  await console.getByRole("button", { name: "Bring back" }).click();
  await question.getByRole("button", { name: "Bring back" }).click();
  await expect(console.getByText("The customer is back")).toBeVisible();
  await signIn(page, member.person.email, member.person.password);
  await expect(
    page.getByRole("heading", { name: "Chats", exact: true }),
  ).toBeVisible();
});
