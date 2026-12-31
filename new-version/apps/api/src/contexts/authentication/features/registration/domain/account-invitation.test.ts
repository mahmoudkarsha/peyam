import { describe, expect, it } from "vitest";
import { hashOfToken } from "@/shared/authentication/token-hash.js";
import {
  AccountInvitation,
  keptSince,
  newInvitationToken,
} from "./account-invitation.js";
import { AccountInvitationNotPendingError } from "./account-invitation.errors.js";

const now = new Date("2026-01-01T00:00:00Z");
const later = (days: number) => new Date(now.getTime() + days * 86_400_000);
const invitation = (days?: number) =>
  AccountInvitation.create({
    id: "1",
    email: "Mia@Example.TEST",
    locale: "en",
    invitedBy: { id: "2", name: "Sam" },
    now,
    ...(days === undefined ? {} : { days }),
  });

describe("an invitation", () => {
  it("is for one address, in small letters, for seven days", () => {
    const made = invitation();

    expect(made.state.email).toBe("mia@example.test");
    expect(made.state.expiresAt).toEqual(later(7));
    expect(made.status(now)).toBe("PENDING");
  });

  it("is expired at its end", () => {
    expect(invitation(1).status(later(1))).toBe("EXPIRED");
  });

  it("can be revoked once, also when it expired", () => {
    const made = invitation(1);

    made.revoke(later(2));

    expect(made.status(later(2))).toBe("REVOKED");
    expect(() => {
      made.revoke(later(3));
    }).toThrow(AccountInvitationNotPendingError);
  });

  it("can't be revoked when it was accepted", () => {
    const made = AccountInvitation.restore({
      ...invitation().state,
      acceptedAt: now,
    });

    expect(made.status(later(100))).toBe("ACCEPTED");
    expect(() => {
      made.revoke(now);
    }).toThrow(AccountInvitationNotPendingError);
  });

  it("is kept for 30 days after its end", () => {
    expect(keptSince(later(30))).toEqual(now);
  });

  it("has a token of 40 letters and digits, and keeps only a hash", () => {
    const token = newInvitationToken();

    expect(token).toMatch(/^[A-Za-z0-9]{40}$/);
    expect(newInvitationToken()).not.toBe(token);
    expect(hashOfToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });
});
