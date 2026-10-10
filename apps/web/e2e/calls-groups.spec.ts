import { expect, test } from '@playwright/test';
import { newPage, PW, seedOrg, signIn } from './helpers';

// Fake camera/microphone so WebRTC runs headless.
test.use({
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  permissions: ['camera', 'microphone', 'notifications'],
});

test('groups and a real WebRTC video call between two browsers', async ({ browser }) => {
  test.setTimeout(120_000);
  const seed = await seedOrg();
  const memberId = seed.memberMe.user.id;
  // Owner opens a direct conversation via the API so both sides have it.
  const conv = await seed.owner.req('POST', '/api/conversations/direct', { userId: memberId });
  expect(conv.status).toBe(201);

  const owner = await newPage(browser);
  const member = await newPage(browser);
  await signIn(owner.page, seed.ownerEmail, PW);
  await signIn(member.page, seed.memberEmail, PW);

  // ---- group: owner creates it from the UI with the member --------------------
  await owner.page.evaluate(() => undefined);
  await owner.page.locator('.tab').nth(1).click();
  await owner.page.locator('.sidebar-body form input').fill(seed.memberMe.active.profile.handle);
  await owner.page.locator('.sidebar-body form button').click();
  await owner.page.locator('.tab').nth(0).click();
  await owner.page.locator('.fab').click();
  await owner.page.locator('.menu button', { hasText: /group/i }).first().click();
  await owner.page.locator('#gname').fill('Project X');
  await owner.page.locator('.picker input[type="checkbox"]').first().check();
  await owner.page.locator('.modal form button.btn:not(.secondary)').click();
  await expect(owner.page.locator('.chat-header .name')).toHaveText('Project X');
  await owner.page.locator('.composer textarea').fill('Kickoff at 10');
  await owner.page.locator('.composer textarea').press('Enter');

  const group = member.page.locator('.list-item', { hasText: 'Project X' });
  await expect(group).toBeVisible();
  await group.click();
  await expect(member.page.locator('.msg-row:not(.me) .text').last()).toHaveText('Kickoff at 10');
  await member.page.screenshot({ path: 'test-results/chat-group.png' });

  // Reply to the message from the member side.
  await member.page.locator('.msg-row:not(.me)').last().hover();
  await member.page.locator('.msg-row:not(.me) .msg-actions .icon-btn').last().click();
  await member.page.locator('.menu button').first().click(); // Reply
  await member.page.locator('.composer textarea').fill('Works for me');
  await member.page.locator('.composer textarea').press('Enter');
  await expect(owner.page.locator('.msg-row:not(.me) .reply-quote').last()).toContainText('Kickoff at 10');

  // ---- video call in the direct conversation -----------------------------------
  await owner.page.goto(`/c/${conv.data.id}`);
  await member.page.goto(`/c/${conv.data.id}`);
  await expect(owner.page.locator('.chat-header')).toBeVisible();
  await expect(member.page.locator('.chat-header')).toBeVisible();
  await owner.page.waitForTimeout(500);

  await owner.page.locator('.chat-header .icon-btn[title]').nth(1).click(); // video call
  await expect(member.page.locator('.call-overlay')).toBeVisible();
  await member.page.locator('.call-btn.accept').click();

  // Both sides reach "active" (timer) and receive remote media.
  await expect(owner.page.locator('.call-overlay video.remote')).toBeVisible({ timeout: 20_000 });
  await expect(member.page.locator('.call-overlay video.remote')).toBeVisible({ timeout: 20_000 });
  const playing = await member.page.locator('.call-overlay video.remote').evaluate(
    (v: HTMLVideoElement) => new Promise<boolean>((res) => {
      const ok = () => res(v.videoWidth > 0);
      if (v.videoWidth > 0) ok();
      else v.addEventListener('resize', ok, { once: true });
      setTimeout(() => res(v.videoWidth > 0), 8000);
    }),
  );
  expect(playing).toBe(true);
  await owner.page.screenshot({ path: 'test-results/call-video.png' });

  await owner.page.locator('.call-btn.hangup').click();
  await expect(member.page.locator('.call-overlay')).toBeHidden();
  await expect(owner.page.locator('.call-overlay')).toBeHidden();

  await owner.ctx.close();
  await member.ctx.close();
});
