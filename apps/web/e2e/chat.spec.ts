import { expect, type Page, test } from '@playwright/test';

const WEB = process.env.WEB_URL ?? 'http://localhost:5173';
const MAILPIT = process.env.MAILPIT ?? 'http://localhost:8025';
const ADMIN = { email: process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com', password: process.env.E2E_ADMIN_PASSWORD ?? 'Admin12345!' };
const PW = 'Passw0rd!x';
const rand = () => Math.random().toString(36).slice(2, 7);

/** Minimal cookie-jar HTTP client through the web origin (same as the browser). */
class Http {
  cookies = new Map<string, string>();
  async req(method: string, path: string, body?: unknown) {
    const res = await fetch(WEB + path, {
      method,
      headers: {
        origin: WEB,
        'content-type': 'application/json',
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair!.indexOf('=');
      this.cookies.set(pair!.slice(0, i), pair!.slice(i + 1));
    }
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : undefined };
  }
}

async function linkFor(to: string, contains: string, since: number): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    for (const m of list.messages ?? []) {
      if (new Date(m.Created).getTime() < since) continue;
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json();
      const url = (msg.Text as string).match(/https?:\/\/\S+/g)?.find((u) => u.includes(contains));
      if (url) return url;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no mail for ${to}`);
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  await expect(page.locator('[data-testid="sidebar"]')).toBeVisible();
}

test('owner and member chat in real time through the UI', async ({ browser }) => {
  // --- setup through the API -------------------------------------------------
  const admin = new Http();
  expect((await admin.req('POST', '/api/auth/sign-in/email', ADMIN)).status).toBe(200);
  const slug = `ui-${rand()}`;
  const ownerEmail = `owner-${slug}@example.com`;
  const since = Date.now();
  const org = await admin.req('POST', '/api/platform/orgs', { name: `UI ${slug}`, slug, ownerEmail, ownerName: 'Olivia Owner' });
  expect(org.status).toBe(201);

  // Owner sets the first password through the emailed link (in the browser).
  const resetLink = await linkFor(ownerEmail, 'reset-password', since);
  const ownerCtx = await browser.newContext();
  const owner = await ownerCtx.newPage();
  await owner.goto(resetLink);
  await owner.locator('#pw').fill(PW);
  await owner.locator('#pw2').fill(PW);
  await owner.locator('form button[type="submit"]').click();
  await expect(owner).toHaveURL(/\/login/, { timeout: 10_000 });
  await signIn(owner, ownerEmail, PW);

  // Owner invites a member via the API (the admin console has its own test).
  const ownerHttp = new Http();
  await ownerHttp.req('POST', '/api/auth/sign-in/email', { email: ownerEmail, password: PW });
  const memberEmail = `member-${slug}@example.com`;
  const inviteSince = Date.now();
  expect((await ownerHttp.req('POST', '/api/auth/organization/invite-member', { email: memberEmail, role: 'member', organizationId: org.data.id })).status).toBe(200);
  const inviteLink = await linkFor(memberEmail, '/invite/', inviteSince);

  // --- member accepts the invitation in the browser ------------------------
  const memberCtx = await browser.newContext();
  const member = await memberCtx.newPage();
  await member.goto(inviteLink.replace(/^https?:\/\/[^/]+/, WEB));
  await member.locator('#name').fill('Mira Member');
  await member.locator('#pw').fill(PW);
  await member.locator('form button[type="submit"]').click();
  await expect(member.locator('[data-testid="sidebar"]')).toBeVisible();
  const memberHandle = (await member.locator('[data-testid="my-handle"]').innerText()).split('@')[1]!.trim();

  // --- owner adds the member as a contact and starts a chat ---------------
  await owner.locator('[data-testid="tab-contacts"]').click();
  await owner.locator('[data-testid="add-contact"] input').fill(memberHandle);
  await owner.locator('[data-testid="add-contact"] button').click();
  await owner.locator('[data-testid="contact-item"]', { hasText: 'Mira Member' }).click();
  await expect(owner.locator('[data-testid="chat-title"]')).toHaveText('Mira Member');
  await owner.locator('[data-testid="composer"] textarea').fill('Hello from the UI 👋');
  await owner.locator('[data-testid="composer"] textarea').press('Enter');
  await expect(owner.locator('[data-testid="message"][data-me] [data-testid="message-text"]').last()).toHaveText('Hello from the UI 👋');

  // --- member receives it live, replies ------------------------------------
  const conv = member.locator('[data-testid="conversation-item"]', { hasText: 'Olivia Owner' });
  await expect(conv).toBeVisible();
  await expect(conv.locator('[data-testid="unread-badge"]')).toHaveText('1');
  await conv.click();
  await expect(member.locator('[data-testid="message"]:not([data-me]) [data-testid="message-text"]').last()).toHaveText('Hello from the UI 👋');
  await member.locator('[data-testid="composer"] textarea').fill('Hi Olivia!');
  await member.locator('[data-testid="composer"] textarea').press('Enter');
  await expect(owner.locator('[data-testid="message"]:not([data-me]) [data-testid="message-text"]').last()).toHaveText('Hi Olivia!');

  // Read receipt: owner's message turns "read" once the member opened the chat.
  await expect(owner.locator('[data-testid="message"][data-me] [data-tick="read"]').last()).toBeVisible();

  // --- language switch to Arabic flips the layout to RTL --------------------
  await member.goto('/login');
  await member.goto('/');
  await member.evaluate(() => localStorage.setItem('messenger.locale', 'ar'));
  await member.reload();
  await expect(member.locator('html')).toHaveAttribute('dir', 'rtl');

  await ownerCtx.close();
  await memberCtx.close();
});
