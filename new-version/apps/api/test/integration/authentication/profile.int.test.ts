import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Person } from "../../support/people.js";

const suspendedOnes = new Set<string>();

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
  test.app.get(OrganizationStandings).findWith((id) =>
    Promise.resolve({
      isSuspended: suspendedOnes.has(id),
    }),
  );
});
afterAll(async () => test.app.close());

describe("the own account", () => {
  it("is shown with its organizations, also while one is suspended", async () => {
    const member = await test.people.member("member");
    suspendedOnes.add(member.organizationId);

    const answer = await member.get("/v1/me").expect(200);

    expect(answer.body).toEqual({
      user: {
        id: member.id,
        email: member.email,
        name: "Mia Test",
        locale: "en",
      },
      organizations: [
        {
          id: member.organizationId,
          name: "Acme",
          slug: `acme-${member.organizationId}`,
          role: "MEMBER",
        },
      ],
      activeOrganizationId: member.organizationId,
      createsGroups: false,
      superAdmin: false,
      twoFactorEnabled: false,
    });
  });

  it("says who may make groups in the active organization", async () => {
    const admin = await test.people.member("admin");
    const member = await test.people.member("member", admin);
    const nowhere = await test.people.person();
    const madeBy = async (who: Person) =>
      (
        (await who.get("/v1/me").expect(200)).body as {
          createsGroups?: boolean;
        }
      ).createsGroups;

    expect(await madeBy(admin)).toBe(true);
    expect(await madeBy(member)).toBe(false);
    expect(await madeBy(nowhere)).toBeUndefined();
    await admin
      .patch(`/v1/members/${member.id}`, { createsGroups: true })
      .expect(200);
    expect(await madeBy(member)).toBe(true);
  });

  it("is nobody else's: not without a login", async () => {
    await test.stranger().get("/v1/me").expect(401);
  });
});
