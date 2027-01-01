import { expect, type Page } from "@playwright/test";
import type { Person } from "./people.ts";
import { codeOf } from "./second-step.ts";
import type { SuperAdmin } from "./super-admins.ts";

/** Fills in the login form, of the web app or of the console. */
export async function signIn(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Types the six digits. The last one sends them. */
export async function typeCode(page: Page, secret: string): Promise<void> {
  await page
    .getByRole("group", { name: "Code" })
    .locator("input")
    .first()
    .click();
  await page.keyboard.type(codeOf(secret));
}

/** Signs in to the console with both steps. */
export async function enterConsole(
  page: Page,
  { email, password, secret }: SuperAdmin,
): Promise<void> {
  await page.goto("/");
  await signIn(page, email, password);
  await expect(
    page.getByRole("heading", { name: "Second step" }),
  ).toBeVisible();
  await typeCode(page, secret);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
}

/** Makes a customer with the form, and gives the password that the console shows once. */
export async function createCustomer(
  page: Page,
  name: string,
  owner: Person,
): Promise<string> {
  await page.goto("/customers/new");
  await page.getByLabel("Customer name").fill(name);
  await page.getByLabel("Name of the first organization").fill(name);
  await page.getByLabel("Name of the owner").fill(owner.name);
  await page.getByLabel("Email of the owner").fill(owner.email);
  await page.getByLabel("How the owner gets in").click();
  await page.getByRole("option", { name: "With a temporary password" }).click();
  await page.getByRole("button", { name: "Create customer" }).click();
  const shown = page.getByRole("alertdialog");
  const password = await shown.locator("code").innerText();
  await shown.getByRole("button", { name: "I noted it" }).click();
  return password;
}
