import { expect, type Browser, type Page } from '@playwright/test';

export const WEB = process.env.WEB_URL ?? 'http://localhost:5173';
export const MAILPIT = process.env.MAILPIT ?? 'http://localhost:8025';
export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com',
  password: process.env.E2E_ADMIN_PASSWORD ?? 'Admin12345!',
};
export const PW = 'Passw0rd!x';
export const rand = () => Math.random().toString(36).slice(2, 7);

/** Minimal cookie-jar HTTP client through the web origin (same as the browser). */
export class Http {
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

export async function linkFor(to: string, contains: string, since: number): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    for (const m of list.messages ?? []) {
      if (new Date(m.Created).getTime() < since) continue;
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json();
      const url = (msg.Text as string).match(/https?:\/\/\S+/g)?.find((u) => u.includes(contains));
      if (url) return url.replace(/^https?:\/\/[^/]+/, WEB);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no mail for ${to}`);
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  await expect(page.locator('[data-testid="sidebar"], [data-testid="admin"], [data-testid="platform"]').first()).toBeVisible();
}

/** Creates an org + owner (password set via the emailed link) and one member, all via the API. */
export async function seedOrg() {
  const admin = new Http();
  expect((await admin.req('POST', '/api/auth/sign-in/email', ADMIN)).status).toBe(200);
  const slug = `s-${rand()}`;
  const ownerEmail = `owner-${slug}@example.com`;
  const since = Date.now();
  const org = await admin.req('POST', '/api/platform/orgs', { name: `Org ${slug}`, slug, ownerEmail, ownerName: 'Olivia Owner' });
  expect(org.status).toBe(201);
  const token = new URL(await linkFor(ownerEmail, 'reset-password', since)).pathname.split('/').pop()!;
  expect((await new Http().req('POST', '/api/auth/reset-password', { newPassword: PW, token })).status).toBe(200);

  const owner = new Http();
  await owner.req('POST', '/api/auth/sign-in/email', { email: ownerEmail, password: PW });
  const memberEmail = `member-${slug}@example.com`;
  const s2 = Date.now();
  await owner.req('POST', '/api/auth/organization/invite-member', { email: memberEmail, role: 'member', organizationId: org.data.id });
  const inviteToken = (await linkFor(memberEmail, '/invite/', s2)).split('/invite/')[1]!;
  const member = new Http();
  const reg = await member.req('POST', `/api/invitations/${inviteToken}/register`, { name: 'Mira Member', password: PW });
  expect(reg.status).toBe(201);
  const memberMe = (await member.req('GET', '/api/me')).data;
  const ownerMe = (await owner.req('GET', '/api/me')).data;
  return { org: org.data, slug, ownerEmail, memberEmail, owner, member, memberMe, ownerMe };
}

export async function newPage(browser: Browser) {
  const ctx = await browser.newContext();
  return { ctx, page: await ctx.newPage() };
}

/** Invites and registers one more member of the seeded org (via the API). */
export async function addMember(owner: Http, orgId: string, name: string) {
  const email = `m-${rand()}-${Date.now()}@example.com`;
  const since = Date.now();
  await owner.req('POST', '/api/auth/organization/invite-member', { email, role: 'member', organizationId: orgId });
  const inviteToken = (await linkFor(email, '/invite/', since)).split('/invite/')[1]!;
  const http = new Http();
  const reg = await http.req('POST', `/api/invitations/${inviteToken}/register`, { name, password: PW });
  expect(reg.status).toBe(201);
  const me = (await http.req('GET', '/api/me')).data;
  return { email, http, me, id: me.user.id as string };
}

/** Creates a group owned by `owner` with the given members (via the API). */
export async function createGroup(owner: Http, name: string, memberIds: string[]) {
  const res = await owner.req('POST', '/api/conversations/groups', { type: 'group', name, memberIds });
  expect(res.status).toBe(201);
  return res.data as { id: string };
}

/** Acknowledges the org call-recording notice if it is showing. */
export async function ackRecordingNotice(page: Page) {
  const btn = page.locator('[data-action="ack-recording-notice"]');
  if (await btn.isVisible().catch(() => false)) {
    await btn.click();
    await expect(page.locator('[data-testid="recording-notice"]')).toBeHidden();
  }
}
