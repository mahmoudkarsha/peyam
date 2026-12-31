import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { startApp, type TestApp } from "../../support/app.js";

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
      superAdmin: false,
      twoFactorEnabled: false,
    });
  });

  it("is nobody else's: not without a login", async () => {
    await test.stranger().get("/v1/me").expect(401);
  });
});
