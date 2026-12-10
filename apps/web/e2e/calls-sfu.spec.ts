import { expect, type Page, test } from '@playwright/test';
import { ackRecordingNotice, addMember, ADMIN, createGroup, Http, newPage, PW, seedOrg, signIn, WEB } from './helpers';

/**
 * Group calls (LiveKit SFU), moderation, screen sharing on both paths and the recording notice.
 * Needs the full stack; the SFU tests skip when the server reports SFU_UNAVAILABLE (no LiveKit)
 * and the recording test skips on RECORDING_UNAVAILABLE (no Egress).
 */

// Fake camera/microphone and a fake screen picker so WebRTC and getDisplayMedia run headless.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--auto-select-desktop-capture-source=Entire screen',
      '--enable-usermedia-screen-capturing',
      '--allow-http-screen-capture',
    ],
  },
  permissions: ['camera', 'microphone', 'notifications'],
});

const UNAVAILABLE = /not available on this server|did not respond in time/i;

/** Waits until the call UI shows up, or returns the error toast text when the server refused. */
async function callOrError(page: Page, ui: string): Promise<string | null> {
  const callUi = page.locator(ui);
  const prejoin = page.locator('[data-action="prejoin-continue"]');
  const error = page.locator('[data-sonner-toast][data-type="error"]');
  await expect(callUi.or(prejoin).or(error).first()).toBeVisible({ timeout: 20_000 });
  if (await error.isVisible()) return (await error.first().textContent()) ?? 'error';
  if (await prejoin.isVisible()) await prejoin.click();
  await expect(callUi).toBeVisible();
  return null;
}

/** Answers a ring or uses the "Join" banner, whichever shows up first. */
async function answer(page: Page) {
  const btn = page.locator('[data-testid="call-accept"]').or(page.locator('[data-action="join-call"]'));
  await expect(btn.first()).toBeVisible({ timeout: 20_000 });
  await btn.first().click();
  const prejoin = page.locator('[data-action="prejoin-continue"]');
  if (await prejoin.isVisible().catch(() => false)) await prejoin.click();
}

async function videoHasFrames(page: Page, selector: string) {
  return page.locator(selector).first().evaluate(
    (v: HTMLVideoElement) =>
      new Promise<boolean>((res) => {
        if (v.videoWidth > 0) return res(true);
        v.addEventListener('resize', () => res(v.videoWidth > 0), { once: true });
        setTimeout(() => res(v.videoWidth > 0), 10_000);
      }),
  );
}

test('group call with three browsers: grid, mute, screen share, remove, end for all', async ({ browser }) => {
  test.setTimeout(180_000);
  const seed = await seedOrg();
  const third = await addMember(seed.owner, seed.org.id, 'Theo Third');
  const memberId: string = seed.memberMe.user.id;
  const group = await createGroup(seed.owner, 'Standup', [memberId, third.id]);

  const owner = await newPage(browser);
  const member = await newPage(browser);
  const other = await newPage(browser);
  await signIn(owner.page, seed.ownerEmail, PW);
  await signIn(member.page, seed.memberEmail, PW);
  await signIn(other.page, third.email, PW);
  for (const p of [owner.page, member.page, other.page]) {
    await p.goto(`/c/${group.id}`);
    await expect(p.locator('[data-testid="chat-header"]')).toBeVisible();
  }

  // Group call buttons exist in groups (allowGroupCalls is on by default).
  await owner.page.locator('[data-testid="chat-header"] [data-call="video"]').click();
  const refused = await callOrError(owner.page, '[data-testid="group-call"]');
  test.skip(refused !== null && UNAVAILABLE.test(refused), `SFU not deployed: ${refused}`);
  expect(refused).toBeNull();

  await answer(member.page);
  await answer(other.page);
  for (const p of [owner.page, member.page, other.page]) {
    await expect(p.locator('[data-testid="group-call"] [data-testid="call-tile"]')).toHaveCount(3, { timeout: 30_000 });
  }
  expect(await videoHasFrames(owner.page, `[data-testid="call-tile"][data-user="${memberId}"] video`)).toBe(true);
  await owner.page.screenshot({ path: 'test-results/group-call-grid.png' });

  // Host mutes the member: the member's own mic control turns off.
  await owner.page.locator('[data-ctl="people"]').click();
  await expect(owner.page.locator('[data-testid="call-people"]')).toBeVisible();
  await owner.page.locator(`[data-testid="call-participant"][data-user="${memberId}"] [data-action="mute-audio"]`).click();
  await expect(member.page.locator('[data-testid="group-call"] [data-ctl="mic"]')).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });

  // The third participant shares a screen; everyone else sees the stage.
  await other.page.locator('[data-testid="group-call"] [data-ctl="screen"]').click();
  await expect(other.page.locator('[data-testid="share-banner"]')).toBeVisible({ timeout: 15_000 });
  await expect(owner.page.locator('[data-testid="gc-stage"] video.gc-screen')).toBeVisible({ timeout: 20_000 });
  await expect(member.page.locator('[data-testid="gc-stage"] video.gc-screen')).toBeVisible({ timeout: 20_000 });
  expect(await videoHasFrames(member.page, '[data-testid="gc-stage"] video.gc-screen')).toBe(true);
  await member.page.screenshot({ path: 'test-results/group-call-screen.png' });

  // Host stops that share.
  await owner.page.locator(`[data-testid="call-participant"][data-user="${third.id}"] [data-action="stop-screen"]`).click();
  await expect(owner.page.locator('[data-testid="gc-stage"] video.gc-screen')).toBeHidden({ timeout: 15_000 });

  // Host removes the third participant.
  await owner.page.locator(`[data-testid="call-participant"][data-user="${third.id}"] [data-action="remove"]`).click();
  await owner.page.locator('[data-testid="confirm-action"]').click();
  await expect(other.page.locator('[data-testid="group-call"]')).toBeHidden({ timeout: 15_000 });
  await expect(owner.page.locator('[data-testid="group-call"] [data-testid="call-tile"]')).toHaveCount(2, { timeout: 15_000 });

  // Host ends the call for everyone.
  await owner.page.locator('[data-action="end-all"]').click();
  await owner.page.locator('[data-testid="confirm-action"]').click();
  await expect(member.page.locator('[data-testid="group-call"]')).toBeHidden({ timeout: 15_000 });
  await expect(owner.page.locator('[data-testid="group-call"]')).toBeHidden();

  // The call log entry appears in the conversation.
  await expect(member.page.locator('[data-testid="call-log"]').last()).toBeVisible({ timeout: 15_000 });

  for (const s of [owner, member, other]) await s.ctx.close();
});

test('no call buttons in channels', async ({ browser }) => {
  const seed = await seedOrg();
  const res = await seed.owner.req('POST', '/api/conversations/groups', { type: 'channel', name: 'News', memberIds: [seed.memberMe.user.id] });
  expect(res.status).toBe(201);
  const owner = await newPage(browser);
  await signIn(owner.page, seed.ownerEmail, PW);
  await owner.page.goto(`/c/${res.data.id}`);
  await expect(owner.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await expect(owner.page.locator('[data-testid="chat-header"] [data-call]')).toHaveCount(0);
  await owner.ctx.close();
});

test('P2P 1:1 call shares a screen through replaceTrack', async ({ browser }) => {
  test.setTimeout(120_000);
  const seed = await seedOrg();
  const conv = await seed.owner.req('POST', '/api/conversations/direct', { userId: seed.memberMe.user.id });
  expect(conv.status).toBe(201);

  const owner = await newPage(browser);
  const member = await newPage(browser);
  await signIn(owner.page, seed.ownerEmail, PW);
  await signIn(member.page, seed.memberEmail, PW);
  await owner.page.goto(`/c/${conv.data.id}`);
  await member.page.goto(`/c/${conv.data.id}`);
  await expect(owner.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await expect(member.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await owner.page.waitForTimeout(500);

  // A voice call: the video transceiver is still negotiated, so sharing needs no new offer.
  await owner.page.locator('[data-testid="chat-header"] [data-call="voice"]').click();
  await expect(member.page.locator('[data-testid="call-accept"]')).toBeVisible({ timeout: 20_000 });
  await member.page.locator('[data-testid="call-accept"]').click();
  await expect(owner.page.locator('[data-testid="call-overlay"][data-mode="p2p"]')).toBeVisible({ timeout: 20_000 });
  const share = owner.page.locator('[data-testid="call-overlay"] [data-ctl="screen"]');
  await expect(share).toBeEnabled({ timeout: 20_000 });

  // Count SDP offers the owner sends from here on: there must be none.
  await owner.page.evaluate(() => {
    const w = window as unknown as { __offers: number };
    w.__offers = 0;
    const orig = RTCPeerConnection.prototype.createOffer;
    RTCPeerConnection.prototype.createOffer = function (this: RTCPeerConnection, ...args: Parameters<typeof orig>) {
      w.__offers++;
      return orig.apply(this, args);
    } as typeof orig;
  });

  await share.click();
  await expect(owner.page.locator('[data-testid="share-banner"]')).toBeVisible({ timeout: 15_000 });
  await expect(member.page.locator('[data-testid="call-overlay"] video.remote.screen')).toBeVisible({ timeout: 20_000 });
  expect(await videoHasFrames(member.page, '[data-testid="call-overlay"] video.remote.screen')).toBe(true);
  expect(await owner.page.evaluate(() => (window as unknown as { __offers: number }).__offers)).toBe(0);
  await member.page.screenshot({ path: 'test-results/p2p-screen.png' });

  await owner.page.locator('[data-testid="share-banner"] button').click();
  await expect(member.page.locator('[data-testid="call-overlay"] video.remote.screen')).toBeHidden({ timeout: 15_000 });

  await owner.page.locator('[data-testid="call-hangup"]').click();
  await expect(member.page.locator('[data-testid="call-overlay"]')).toBeHidden({ timeout: 15_000 });
  await owner.ctx.close();
  await member.ctx.close();
});

test('recording notice: live modal, notice at sign-in, and a recorded 1:1 call', async ({ browser }) => {
  test.setTimeout(150_000);
  const seed = await seedOrg();
  const conv = await seed.owner.req('POST', '/api/conversations/direct', { userId: seed.memberMe.user.id });
  expect(conv.status).toBe(201);
  const late = await addMember(seed.owner, seed.org.id, 'Lena Late');

  const member = await newPage(browser);
  await signIn(member.page, seed.memberEmail, PW);
  await expect(member.page.locator('[data-testid="sidebar"]')).toBeVisible();

  // Only the owner may turn recording on; Egress must be deployed.
  const on = await seed.owner.req('PATCH', '/api/org/settings', { recordCalls: true });
  const code = (on.data as { code?: string } | undefined)?.code ?? '';
  test.skip(on.status >= 400 && /RECORDING_UNAVAILABLE/.test(JSON.stringify(on.data ?? '')), `Egress not deployed (${code})`);
  expect(on.status).toBe(200);

  // Online member: the notice arrives live and must be acknowledged.
  await expect(member.page.locator('[data-testid="recording-notice"]')).toBeVisible({ timeout: 15_000 });
  await member.page.keyboard.press('Escape');
  await expect(member.page.locator('[data-testid="recording-notice"]')).toBeVisible(); // cannot be dismissed
  await member.page.locator('[data-action="ack-recording-notice"]').click();
  await expect(member.page.locator('[data-testid="recording-notice"]')).toBeHidden();
  await member.page.reload();
  await expect(member.page.locator('[data-testid="sidebar"]')).toBeVisible();
  await expect(member.page.locator('[data-testid="recording-notice"]')).toBeHidden();

  // A member who was offline sees it at sign-in.
  const lateMember = await newPage(browser);
  await signIn(lateMember.page, late.email, PW);
  await expect(lateMember.page.locator('[data-testid="recording-notice"]')).toBeVisible({ timeout: 15_000 });
  await lateMember.ctx.close();

  // A recorded 1:1 call goes through the SFU: pre-join notice, then the indicator on both sides.
  const owner = await newPage(browser);
  await signIn(owner.page, seed.ownerEmail, PW);
  await ackRecordingNotice(owner.page);
  await owner.page.goto(`/c/${conv.data.id}`);
  await member.page.goto(`/c/${conv.data.id}`);
  // The callee's socket must be connected before the ring, which is not replayed.
  await expect(owner.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await expect(member.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await owner.page.waitForTimeout(500);
  await expect(owner.page.locator('[data-testid="chat-header"] [data-call="voice"]')).toHaveAttribute('data-recorded', 'true');
  await owner.page.locator('[data-testid="chat-header"] [data-call="voice"]').click();
  const refused = await callOrError(owner.page, '[data-testid="call-overlay"][data-mode="sfu"]');
  if (refused === null) {
    await expect(member.page.locator('[data-testid="call-overlay"] [data-testid="call-rec-notice"]')).toBeVisible({ timeout: 20_000 });
    await member.page.locator('[data-testid="call-accept"]').click();
    await expect(owner.page.locator('[data-testid="rec-indicator"]')).toBeVisible({ timeout: 30_000 });
    await expect(member.page.locator('[data-testid="rec-indicator"]')).toBeVisible({ timeout: 30_000 });
    await owner.page.locator('[data-testid="call-hangup"]').click();
    await expect(member.page.locator('[data-testid="call-overlay"]')).toBeHidden({ timeout: 15_000 });
  } else {
    // Recording is on, so Egress and LiveKit are deployed: a refused call is a real failure.
    expect(refused, 'recorded call was refused').toBeNull();
  }

  await seed.owner.req('PATCH', '/api/org/settings', { recordCalls: false });
  await owner.ctx.close();
  await member.ctx.close();
});

/** GET through the web origin with an Http client's cookies, returning the raw response. */
async function rawGet(http: Http, path: string, headers: Record<string, string> = {}) {
  return fetch(WEB + path, {
    headers: { origin: WEB, cookie: [...http.cookies].map(([k, v]) => `${k}=${v}`).join('; '), ...headers },
  });
}

test('a recorded call is stored as mp4 and only the owner and platform admin can open it', async ({ browser }) => {
  test.setTimeout(180_000);
  const seed = await seedOrg();
  const conv = await seed.owner.req('POST', '/api/conversations/direct', { userId: seed.memberMe.user.id });
  const on = await seed.owner.req('PATCH', '/api/org/settings', { recordCalls: true });
  test.skip(on.status >= 400 && /RECORDING_UNAVAILABLE/.test(JSON.stringify(on.data ?? '')), 'Egress not deployed');
  expect(on.status).toBe(200);

  const owner = await newPage(browser);
  const member = await newPage(browser);
  await signIn(owner.page, seed.ownerEmail, PW);
  await signIn(member.page, seed.memberEmail, PW);
  await ackRecordingNotice(owner.page);
  await ackRecordingNotice(member.page);
  await owner.page.goto(`/c/${conv.data.id}`);
  await member.page.goto(`/c/${conv.data.id}`);
  // The callee's socket must be connected before the ring, which is not replayed.
  await expect(owner.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await expect(member.page.locator('[data-testid="chat-header"]')).toBeVisible();
  await owner.page.waitForTimeout(500);
  await owner.page.locator('[data-testid="chat-header"] [data-call="video"]').click();
  expect(await callOrError(owner.page, '[data-testid="call-overlay"][data-mode="sfu"]')).toBeNull();
  await member.page.locator('[data-testid="call-accept"]').click();
  await expect(owner.page.locator('[data-testid="rec-indicator"]')).toBeVisible({ timeout: 45_000 });
  await owner.page.waitForTimeout(10_000);
  await owner.page.locator('[data-testid="call-hangup"]').click();
  await expect(member.page.locator('[data-testid="call-overlay"]')).toBeHidden({ timeout: 15_000 });

  // Egress uploads, then the worker finalizes the recording.
  let rec: { callId: string; status: string } | undefined;
  await expect
    .poll(
      async () => {
        rec = (await seed.owner.req('GET', '/api/org/recordings')).data?.items?.[0];
        return rec?.status;
      },
      { timeout: 60_000, intervals: [2_000] },
    )
    .toBe('ready');

  const file = await rawGet(seed.owner, `/api/org/recordings/${rec!.callId}/file`, { range: 'bytes=0-15' });
  expect(file.status).toBe(206);
  expect(file.headers.get('content-type')).toBe('video/mp4');
  expect(Buffer.from(await file.arrayBuffer()).subarray(4, 8).toString()).toBe('ftyp');

  // Participants can't open it; the platform admin can, and both accesses are logged.
  expect((await rawGet(seed.member, `/api/org/recordings/${rec!.callId}/file`)).status).toBe(403);
  const admin = new Http();
  await admin.req('POST', '/api/auth/sign-in/email', ADMIN);
  const pf = await rawGet(admin, `/api/platform/orgs/${seed.org.id}/recordings/${rec!.callId}/file`, { range: 'bytes=0-15' });
  expect(pf.status).toBe(206);
  const log = await seed.owner.req('GET', `/api/org/recordings/access-log?callId=${rec!.callId}`);
  const kinds = (log.data as { actorKind: string }[]).map((e) => e.actorKind);
  expect(kinds).toEqual(expect.arrayContaining(['owner', 'platform-admin']));

  await seed.owner.req('PATCH', '/api/org/settings', { recordCalls: false });
  await owner.ctx.close();
  await member.ctx.close();
});
