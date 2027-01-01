import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import type { Member } from "../../support/people.js";

let test: TestApp;
let owner: Member;
let admin: Member;
let member: Member;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleAreaModule] });
  owner = await test.people.member("owner");
  admin = await test.people.member("admin", owner);
  member = await test.people.member("member", owner);
});
afterAll(async () => test.app.close());

describe("a role", () => {
  it("decides what a member may do", async () => {
    await member.get("/v1/notes").expect(200);
    await member.post("/v1/notes", { title: "Mine" }).expect(403);
    await admin.post("/v1/notes", { title: "Mine" }).expect(201);
  });
});

describe("somebody without an organization", () => {
  it("hears that one is missing", async () => {
    const person = await test.people.person();

    const answer = await person.get("/v1/notes");

    expect(answer.status).toBe(403);
    expect(answer.body).toMatchObject({ code: "NO_ORGANIZATION" });
  });

  it("can't choose one where they aren't a member", async () => {
    const person = await test.people.person();

    const answer = await person.post("/api/auth/organization/set-active", {
      organizationId: owner.organizationId,
    });

    expect(answer.status).toBe(403);
  });

  it("is also somebody who was removed a moment ago (AUTHZ-CUST-03)", async () => {
    const member = await test.people.member("member", owner);
    await member.get("/v1/notes").expect(200);
    const pool = test.app.get<Pool>(AUTH_POOL);
    await pool.query(
      "delete from members where user_id = $1 and organization_id = $2",
      [member.id, member.organizationId],
    );

    const answer = await member.get("/v1/notes");

    expect(answer.body).toMatchObject({ code: "NO_ORGANIZATION" });
  });
});

it("refuses a change that another website sends", async () => {
  const cookie = { Cookie: `better-auth.session_token=${owner.session}` };

  const answers = [
    await test.stranger(cookie).post("/v1/notes", { title: "Not mine" }),
    await test
      .stranger({ ...cookie, Origin: "https://evil.example" })
      .post("/v1/notes", { title: "Not mine" }),
  ];

  expect(answers.map(({ status }) => status)).toEqual([403, 403]);
});
