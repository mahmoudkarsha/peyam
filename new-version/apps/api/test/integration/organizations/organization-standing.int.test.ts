import { Body, Controller, Module, Post } from "@nestjs/common";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  OrganizationSuspensions,
  OrganizationsAreaModule,
} from "@/contexts/organizations/index.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { startApp, type TestApp } from "../../support/app.js";
import { OWNER_DATABASE } from "../../support/databases.js";
import type { Person } from "../../support/people.js";

interface Command {
  organizationId: string;
  reason?: string;
}

/** Stands in for the operations console, which will call the facade. */
@Controller("v1/operations/test-standing")
class OperationsController {
  constructor(private readonly suspensions: OrganizationSuspensions) {}

  @Needs("accountInvitation:create")
  @Post()
  async change(@Body() body: Command): Promise<object> {
    const { organizationId, reason } = body;
    return reason === undefined
      ? this.suspensions.unsuspend(organizationId)
      : this.suspensions.suspend(organizationId, reason);
  }
}

@Module({
  imports: [OrganizationsAreaModule],
  controllers: [OperationsController],
})
class StandingTestModule {}

const owner = new Client({ connectionString: OWNER_DATABASE });
let test: TestApp;
let admin: Person;
beforeAll(async () => {
  await owner.connect();
  // The audit log shows all of its entries only to who asks for it.
  await owner.query("set app.reads_whole_audit_log = 'on'");
  test = await startApp({ imports: [StandingTestModule] });
  admin = await test.people.superAdmin();
});
afterAll(async () => {
  await test.app.close();
  await owner.end();
});

const change = async (command: object) =>
  admin.post("/v1/operations/test-standing", command).expect(201);

describe("suspension", () => {
  it("refuses the members at once, until it is lifted", async () => {
    const mia = await test.people.member("owner");
    await mia.get("/v1/audit-log-entries").expect(200);

    await change({ organizationId: mia.organizationId, reason: "Fraud" });
    const refused = await mia.get("/v1/audit-log-entries");
    await change({ organizationId: mia.organizationId });

    expect(refused.body).toMatchObject({ code: "ORGANIZATION_SUSPENDED" });
    await mia.get("/v1/audit-log-entries").expect(200);
  });
});

it("lifts a suspension, and undoes no deletion with it", async () => {
  const mia = await test.people.member("owner");
  const { organizationId } = mia;
  await mia.delete(`/v1/organizations/${organizationId}`).expect(204);
  const suspensions = test.app.get(OrganizationSuspensions);
  await change({ organizationId, reason: "Fraud" });
  const { suspendedReason } = await suspensions.get(organizationId);
  expect(suspendedReason).toMatch(/^Fraud An owner deleted it\./);

  await change({ organizationId });

  expect(await suspensions.suspensionOf(organizationId)).toBeUndefined();
  const { deletedAt, suspendedAt } = await suspensions.get(organizationId);
  expect(deletedAt).toBeInstanceOf(Date);
  expect(suspendedAt).toEqual(deletedAt);
  const answer = await mia.post("/api/auth/organization/set-active", {
    organizationId,
  });
  expect(answer.body).toMatchObject({ code: "ORGANIZATION_NOT_FOUND" });
});

it("writes each change down, and tells other areas with it", async () => {
  const { organizationId } = await test.people.member("owner");
  await change({ organizationId, reason: "Fraud" });
  await change({ organizationId });
  await change({ organizationId });

  const entries = await owner.query(
    "select action, after, in_console from audit_log where organization_id = $1 order by id",
    [organizationId],
  );
  const events = await owner.query(
    "select subject from outbox where organization_id = $1 and type like '%publish-event' order by created_at, id",
    [organizationId],
  );

  expect(entries.rows).toMatchObject([
    {
      action: "organization.suspended",
      after: { reason: "Fraud" },
      in_console: true,
    },
    { action: "organization.unsuspended", after: null },
  ]);
  expect(events.rows).toEqual([{ subject: "OrganizationSuspended" }]);
});
