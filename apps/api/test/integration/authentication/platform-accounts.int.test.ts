import { randomUUID } from "node:crypto";
import { Injectable, Module } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  AccountBlocked,
  PlatformAccounts,
} from "@/contexts/authentication/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { EmailError } from "@/shared/email/email-sender.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ask } from "../../support/operations/console.js";
import { links } from "../../support/sign-up.js";

/** Stands for the areas that will listen. */
@Injectable()
class Blocked {
  readonly users: string[] = [];

  @ListensTo(AccountBlocked)
  hear({ userId }: AccountBlocked): void {
    this.users.push(userId);
  }
}
@Module({ providers: [Blocked] })
class BlockedModule {}

let test: TestApp;
let accounts: PlatformAccounts;
beforeAll(async () => {
  test = await startApp({ imports: [BlockedModule] });
  accounts = test.app.get(PlatformAccounts);
});
afterAll(async () => test.app.close());

describe("a change of an account", () => {
  it("is undone with the transaction that it belongs to", async () => {
    const person = await test.people.person();

    const failed = test.app.get(UnitOfWork).run(async () => {
      await accounts.ban(person.id, { reason: "Abuse" });
      throw new Error("the audit log is away");
    });

    await expect(failed).rejects.toThrow("the audit log is away");
    expect(await accounts.find(person.id)).toMatchObject({ banned: false });
    const session = await person.get("/api/auth/get-session").expect(200);
    expect(session.body).toMatchObject({ user: { id: person.id } });
  });

  it("tells the other areas of a ban", async () => {
    const person = await test.people.person();

    await accounts.ban(person.id, { reason: "Abuse" });

    await vi.waitFor(() => {
      expect(test.app.get(Blocked).users).toContain(person.id);
    });
  });

  it("knows no account that isn't there", async () => {
    expect(await accounts.find(randomUUID())).toBeUndefined();
  });
});

describe("the super admins", () => {
  it("are those who can do something now", async () => {
    const admin = await test.people.superAdmin();
    const person = await test.people.person();
    expect(await accounts.holdSuperAdmin(admin.id)).toBe(true);
    expect(await accounts.holdSuperAdmin(person.id)).toBe(false);

    await accounts.ban(admin.id, { expiresAt: new Date(Date.now() + 60_000) });
    expect(await accounts.holdSuperAdmin(admin.id)).toBe(false);

    await accounts.unban(admin.id);
    expect(await accounts.holdSuperAdmin(admin.id)).toBe(true);
    expect(await accounts.superAdmins()).toContainEqual({
      id: admin.id,
      email: admin.email,
      locale: "en",
    });
  });
});

describe("the email with the first link", () => {
  const waiting = async (userId: string) =>
    ask("select 1 from outbox where subject = $1", [userId]);

  it("leaves nothing in the outbox once it is sent", async () => {
    const person = await test.people.person();

    await accounts.sendPasswordLink(person.id, "Acme");

    expect(await links(test, person.email, 1)).toHaveLength(1);
    await vi.waitFor(async () => {
      expect(await waiting(person.id)).toEqual([]);
    });
  });

  it("isn't tried again for an address that no server takes", async () => {
    const person = await test.people.person();
    const send = vi
      .spyOn(test.emails, "send")
      .mockRejectedValue(new EmailError("EENVELOPE", 550));

    await accounts.sendPasswordLink(person.id, "Acme");

    await vi.waitFor(async () => {
      expect(send).toHaveBeenCalledOnce();
      expect(await waiting(person.id)).toEqual([]);
    });
    send.mockRestore();
  });
});

it("remembers the first login, and no later one", async () => {
  const person = await test.people.person();
  const firstLogin = async () =>
    ask<{ first_login_at: Date | null }>(
      "select first_login_at from users where id = $1",
      [person.id],
    );
  const [before] = await firstLogin();
  expect(before?.first_login_at).not.toBeNull();

  await test
    .stranger({ Origin: "http://web.test" })
    .post("/api/auth/sign-in/email", {
      email: person.email,
      password: "a-long-enough-password",
    })
    .expect(200);

  expect(await firstLogin()).toEqual([before]);
});
