import { describe, expect, it } from "vitest";
import {
  memberRoles,
  permissionsOfMember,
  permissionsOfPerson,
} from "./index.js";

/** What people of an organization write, send and record. */
const PRIVATE_THINGS = [
  "call",
  "conversation",
  "file",
  "message",
  "recording",
  "recordingSettings",
];

const thingOf = (permission: string) => permission.split(":")[0] ?? "";

describe("permissionsOfPerson", () => {
  it("gives nothing to the role that everybody has", () => {
    expect(permissionsOfPerson("user")).toEqual([]);
  });

  it("lets a super admin suspend an organization", () => {
    expect(permissionsOfPerson("super-admin")).toContain(
      "customerOrganization:suspend",
    );
  });

  // ADR 0006
  it("gives a super admin nothing about recordings, conversations, messages, files and calls", () => {
    const things = permissionsOfPerson("super-admin").map(thingOf);
    expect(things.filter((thing) => PRIVATE_THINGS.includes(thing))).toEqual(
      [],
    );
  });

  it("gives a super admin none of the login library's own permissions", () => {
    const things = permissionsOfPerson("super-admin").map(thingOf);
    expect(things).not.toContain("user");
    expect(things).not.toContain("session");
  });

  it.each([null, undefined, "", "admin", "owner"])(
    "gives nothing for %s, which is no role of a person",
    (role) => {
      expect(permissionsOfPerson(role)).toEqual([]);
    },
  );
});

describe("permissionsOfMember", () => {
  it.each([
    ["member", "message:create", "conversation:createGroup"],
    ["admin", "conversation:createGroup", "organizationSettings:update"],
    ["owner", "organizationSettings:update", "customerOrganization:read"],
  ])("lets a %s do %s and not %s", (role, allowed, refused) => {
    const permissions: readonly string[] = permissionsOfMember(role);
    expect(permissions).toContain(allowed);
    expect(permissions).not.toContain(refused);
  });

  // ADR 0006
  it("gives recordings and their settings to owners only", () => {
    const ofRecordings = (role: string) =>
      permissionsOfMember(role).filter((name) => name.startsWith("recording"));
    expect(ofRecordings("member")).toEqual([]);
    expect(ofRecordings("admin")).toEqual([]);
    expect(ofRecordings("owner")).toEqual([
      "recording:read",
      "recording:delete",
      "recordingSettings:update",
    ]);
  });

  it("gives each role everything of the one before it", () => {
    const [member, admin, owner] = Object.keys(memberRoles).map((name) =>
      permissionsOfMember(name),
    );
    expect(admin).toEqual(expect.arrayContaining([...(member ?? [])]));
    expect(owner).toEqual(expect.arrayContaining([...(admin ?? [])]));
  });

  it("adds the permissions of several roles", () => {
    expect(permissionsOfMember("member,admin")).toEqual(
      expect.arrayContaining(["message:create", "auditLog:read"]),
    );
  });

  it("gives nothing for a role that doesn't exist", () => {
    expect(permissionsOfMember("super-admin")).toEqual([]);
  });
});
