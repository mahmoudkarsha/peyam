import { Logger } from "@nestjs/common";
import { expect, it, vi } from "vitest";
import { type NewAccount, SignUps } from "./sign-ups.js";

const ATTEMPT = { email: "mia@example.test" };
const ACCOUNT: NewAccount = { id: "1", email: ATTEMPT.email };

it("invites nobody without the feature that knows the invitations", async () => {
  expect(await new SignUps().isInvited(ATTEMPT)).toBe(false);
});

it("lets in whom one of the features knows", async () => {
  const signUps = new SignUps();
  signUps.letInWith(async () => Promise.resolve(false));
  expect(await signUps.isInvited(ATTEMPT)).toBe(false);

  signUps.letInWith(async ({ email }) =>
    Promise.resolve(email === ATTEMPT.email),
  );
  expect(await signUps.isInvited(ATTEMPT)).toBe(true);
});

it("tells every listener about an account, also when one of them fails", async () => {
  const log = vi.spyOn(Logger.prototype, "error").mockReturnValue(undefined);
  const signUps = new SignUps();
  const listener = vi.fn(async () => Promise.resolve());
  signUps.whenCreated(async () => Promise.reject(new Error("no database")));
  signUps.whenCreated(listener);

  await signUps.tellCreated(ACCOUNT);

  expect(listener).toHaveBeenCalledWith(ACCOUNT);
  expect(log).toHaveBeenCalledOnce();
});
