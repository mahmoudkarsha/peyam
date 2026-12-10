import { devices, expect, test } from '@playwright/test';
import { PW, seedOrg, signIn } from './helpers';

test('Arabic RTL on a phone and Kurmanji on desktop', async ({ browser }) => {
  const seed = await seedOrg();
  const conv = await seed.owner.req('POST', '/api/conversations/direct', { userId: seed.memberMe.user.id });

  // Arabic, mobile viewport
  const phone = await browser.newContext({ ...devices['Pixel 7'] });
  await phone.addInitScript(() => localStorage.setItem('messenger.locale', 'ar'));
  const p = await phone.newPage();
  await signIn(p, seed.memberEmail, PW);
  await expect(p.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(p.locator('[data-testid="tab-chats"]')).toHaveText('المحادثات');
  await p.screenshot({ path: 'test-results/ar-mobile-list.png' });
  await p.goto(`/c/${conv.data.id}`);
  await expect(p.locator('[data-testid="composer"] textarea')).toBeVisible();
  // On phones the list is hidden while a conversation is open.
  await expect(p.locator('[data-testid="sidebar"]')).toBeHidden();
  await p.locator('[data-testid="composer"] textarea').fill('مرحبا');
  await p.locator('[data-testid="composer"] textarea').press('Enter');
  await expect(p.locator('[data-testid="message"][data-me] [data-testid="message-text"]').last()).toHaveText('مرحبا');
  await p.screenshot({ path: 'test-results/ar-mobile-chat.png' });
  await phone.close();

  // Kurmanji, desktop
  const desk = await browser.newContext();
  await desk.addInitScript(() => localStorage.setItem('messenger.locale', 'ku'));
  const d = await desk.newPage();
  await signIn(d, seed.ownerEmail, PW);
  await expect(d.locator('html')).toHaveAttribute('dir', 'ltr');
  await d.goto(`/c/${conv.data.id}`);
  await expect(d.locator('[data-testid="message"]:not([data-me]) [data-testid="message-text"]').last()).toHaveText('مرحبا');
  await expect(d.locator('[data-testid="chat-title"]')).toHaveText('Mira Member');
  await d.screenshot({ path: 'test-results/ku-desktop-chat.png' });
  await desk.close();
});
