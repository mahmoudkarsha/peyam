import { expect } from "@playwright/test";
import { typeCode } from "./support/console.ts";
import { secretIn } from "./support/second-step.ts";
import { setUpSecondStep } from "./support/super-admins.ts";
import { test } from "./support/test.ts";

test("whoever has no second step sets one up when the owner asks for it, and goes on", async ({
  office: { owner, member },
}) => {
  const { page, person } = member;
  await page.goto("/calls");
  await setUpSecondStep(owner.client, owner.person.password);

  await owner.page.goto("/administration/settings");
  await owner.page
    .getByRole("switch", { name: "Everybody needs a second step" })
    .click();
  const question = owner.page.getByRole("alertdialog");
  await question.getByRole("button", { name: "Confirm" }).click();
  await expect(owner.page.getByText("Settings saved")).toBeVisible();

  await page.goto("/calls");
  await page.getByRole("button", { name: "Set it up now" }).click();
  await page.getByLabel("Password", { exact: true }).fill(person.password);
  await page.getByRole("button", { name: "Continue" }).click();
  const link = page.locator('a[href^="otpauth:"]');
  const uri = (await link.getAttribute("href")) ?? "";
  await typeCode(page, secretIn(uri));
  await page.getByRole("button", { name: "I saved them" }).click();

  await expect(page).toHaveURL(/\/calls$/);
  await expect(page.getByRole("heading", { name: "Past calls" })).toBeVisible();
});
