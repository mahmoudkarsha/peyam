import { describe, expect, it } from "vitest";
import {
  InvitationForOtherAddressError,
  InvitationKeyReusedError,
  InvitationNotPendingError,
} from "./organization-invitation.errors.js";
import {
  endOf,
  keptSince,
  newToken,
  type OrganizationInvitation,
  refuseOtherOrder,
  refuseTaking,
  statusOf,
} from "./organization-invitation.js";

const NOW = new Date("2027-01-01T10:00:00Z");
const invitation: OrganizationInvitation = {
  id: "00000000-0000-7000-8000-000000000001",
  email: "mia@example.test",
  role: "MEMBER",
  locale: "ku",
  status: "PENDING",
  invitedBy: { id: "00000000-0000-7000-8000-000000000002", name: "Alan" },
  createdAt: NOW,
  expiresAt: endOf(NOW),
};

describe("an invitation", () => {
  it("lasts 7 days, and is kept for 30 more", () => {
    expect(endOf(NOW).toISOString()).toBe("2027-01-08T10:00:00.000Z");
    expect(keptSince(NOW).toISOString()).toBe("2026-12-02T10:00:00.000Z");
  });

  it("is over at its end, unless it was answered before", () => {
    const { expiresAt } = invitation;
    expect(statusOf(invitation, NOW)).toBe("PENDING");
    expect(statusOf(invitation, expiresAt)).toBe("EXPIRED");
    expect(statusOf({ status: "ACCEPTED", expiresAt }, expiresAt)).toBe(
      "ACCEPTED",
    );
  });

  it("has a secret that nobody guesses, and that fits into an address", () => {
    expect(newToken()).toMatch(/^[\w-]{43}$/);
    expect(newToken()).not.toBe(newToken());
  });
});

describe("taking an invitation", () => {
  it("works for the invited address, whatever the case", () => {
    expect(() => {
      refuseTaking(invitation, "Mia@Example.test", NOW);
    }).not.toThrow();
  });

  it("is refused for another address, and for one that is over", () => {
    expect(() => {
      refuseTaking(invitation, "other@example.test", NOW);
    }).toThrow(InvitationForOtherAddressError);
    expect(() => {
      refuseTaking({ ...invitation, status: "REVOKED" }, "x@y.test", NOW);
    }).toThrow(InvitationNotPendingError);
  });
});

describe("a repeated key", () => {
  it("gives the first invitation only for the same request", () => {
    expect(() => {
      refuseOtherOrder(invitation, { ...invitation, locale: "tr" });
    }).not.toThrow();
    expect(() => {
      refuseOtherOrder(invitation, { ...invitation, role: "ADMIN" });
    }).toThrow(InvitationKeyReusedError);
  });
});
