import { Controller, Get, Module } from "@nestjs/common";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AllowWhenSuspended, Public } from "@/shared/authentication/marks.js";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { AnyUser, Needs } from "@/shared/authorization/authorization.guard.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Member } from "../../support/people.js";

@Controller("v1/example")
class ExampleController {
  @Needs("conversation:read")
  @Get("work")
  work(): object {
    return {};
  }

  @AllowWhenSuspended()
  @Needs("conversation:read")
  @Get("standing")
  standing(): object {
    return {};
  }

  @AnyUser()
  @Get("any-user")
  anyUser(): object {
    return {};
  }

  @Needs("accountInvitation:create")
  @Get("operations")
  operations(): object {
    return {};
  }

  @Public()
  @Get("public")
  public(): object {
    return {};
  }
}

@Module({ controllers: [ExampleController] })
class ExampleModule {}

let test: TestApp;
let owner: Member;
const suspended = new Set<string>();
beforeAll(async () => {
  test = await startApp({ imports: [ExampleModule] });
  test.app
    .get(OrganizationStandings)
    .findWith((id) => Promise.resolve({ isSuspended: suspended.has(id) }));
});
beforeEach(async () => {
  suspended.clear();
  owner = await test.people.member("owner");
});
afterAll(async () => test.app.close());

const REFUSED = { status: 403, code: "ORGANIZATION_SUSPENDED" };

describe("a suspended organization", () => {
  it("is refused, also what needs no permission", async () => {
    suspended.add(owner.organizationId);

    const answers = [
      await owner.get("/v1/example/work"),
      await owner.get("/v1/example/any-user"),
    ];

    expect(answers.map(({ body }) => body as unknown)).toEqual(
      answers.map(() => expect.objectContaining(REFUSED) as unknown),
    );
  });

  it("still gets to what is marked for it", async () => {
    suspended.add(owner.organizationId);

    await owner.get("/v1/example/standing").expect(200);
    await owner.get("/v1/example/public").expect(200);
  });

  it("stops nobody else, and works again after it", async () => {
    const other = await test.people.member("owner");
    suspended.add(other.organizationId);
    await owner.get("/v1/example/work").expect(200);
    await other.get("/v1/example/work").expect(403);

    suspended.clear();

    await other.get("/v1/example/work").expect(200);
  });

  it("doesn't stop a super admin who works in it from lifting the suspension", async () => {
    const { organizationId } = owner;
    const person = await test.people.superAdmin();
    const admin = await test.people.join(person, organizationId, "owner");
    suspended.add(organizationId);

    await admin.get("/v1/example/operations").expect(200);
    const own = await admin.get("/v1/example/work");

    expect(own.body).toMatchObject(REFUSED);
  });
});
