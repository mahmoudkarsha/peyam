import { expect, test } from '@playwright/test';
import { ADMIN, linkFor, newPage, PW, rand, seedOrg, signIn } from './helpers';

test('platform admin creates an organization from the console', async ({ browser }) => {
  const { ctx, page } = await newPage(browser);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto('/platform');
  await expect(page.locator('[data-testid="platform"] [data-sidebar="sidebar"]')).toBeVisible();
  await page.screenshot({ path: 'test-results/platform-overview.png', fullPage: true });

  await page.goto('/platform/orgs');
  const name = `Console Org ${rand()}`;
  const ownerEmail = `console-${rand()}@example.com`;
  await page.getByRole('button', { name: /create|new/i }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#org-name').fill(name);
  // slug is suggested from the name; owner email + name follow
  await dialog.locator('#org-owner-email').fill(ownerEmail);
  await dialog.locator('#org-owner-name').fill('Console Owner');
  const since = Date.now();
  await dialog.locator('form button[type="submit"]').click();
  // After creation the console opens the organization's detail page.
  await expect(page.locator('h1')).toContainText(name);
  await page.screenshot({ path: 'test-results/platform-org-detail.png', fullPage: true });
  await page.goto('/platform/orgs');
  await expect(page.locator('[data-testid="orgs-table"]')).toContainText(name);
  expect(await linkFor(ownerEmail, 'reset-password', since)).toContain('reset-password');
  await ctx.close();
});

test('org owner manages members, invitations and policies', async ({ browser }) => {
  const seed = await seedOrg();
  const { ctx, page } = await newPage(browser);
  await signIn(page, seed.ownerEmail, PW);

  await page.goto('/admin');
  await expect(page.locator('[data-testid="stat-card"]').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/admin-overview.png', fullPage: true });

  // Members list shows the invited member.
  await page.goto('/admin/members');
  await expect(page.locator('[data-testid="members-table"]')).toContainText('Mira Member');
  await page.screenshot({ path: 'test-results/admin-members.png', fullPage: true });

  // Invite someone new through the UI → an email is sent.
  await page.goto('/admin/invitations');
  const email = `new-${rand()}@example.com`;
  await page.locator('#invite-email').fill(email);
  const since = Date.now();
  await page.locator('[data-testid="invite-send"]').click();
  await expect(page.locator('[data-testid="invitations-table"]')).toContainText(email);
  expect(await linkFor(email, '/invite/', since)).toContain('/invite/');

  // Policies: enable single-device (owners only).
  await page.goto('/admin/settings');
  const policies = page.locator('[data-section="policies"]');
  const toggle = policies.getByRole('switch').first();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await policies.locator('[data-action="save"]').click();
  await expect.poll(async () => (await seed.owner.req('GET', '/api/org/settings')).data.singleDevice).toBe(true);
  await page.screenshot({ path: 'test-results/admin-settings.png', fullPage: true });
  await ctx.close();
});
