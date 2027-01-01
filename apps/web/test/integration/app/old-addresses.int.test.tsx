import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openApp } from "../../support/open-app";
import { asUser, asVisitor } from "../../support/world";

describe("the addresses of the version before", () => {
  it.each([
    ["/admin", "/administration"],
    ["/admin/members?query=di", "/administration/members?query=di"],
    ["/admin/invitations", "/administration/invitations"],
    ["/admin/settings/", "/administration/settings"],
    ["/admin/recordings?status=READY", "/recordings?status=READY"],
    ["/admin/whatever", "/administration"],
    ["/admin//evil.example", "/administration"],
    ["/c/abc", "/chats/abc"],
    ["/c/%2F%2Fevil.example", "/chats/%2F%2Fevil.example"],
  ])("leads from %s to %s", async (old, now) => {
    asUser();
    const { address } = openApp(old);
    await waitFor(() => {
      expect(address()).toBe(now);
    });
  });

  it.each([
    ["/login", "/sign-in"],
    ["/login?next=%2Finvite%2Fabc", "/sign-in?redirect=%2Finvite%2Fabc"],
  ])("leads a visitor from %s to %s", async (old, now) => {
    asVisitor();
    const { address } = openApp(old);
    await waitFor(() => {
      expect(address()).toBe(now);
    });
  });
});
