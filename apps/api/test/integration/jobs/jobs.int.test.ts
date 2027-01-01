import { randomUUID } from "node:crypto";
import { Injectable, Module, type OnModuleInit } from "@nestjs/common";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import { MessageCleaner } from "@/shared/jobs/message-cleaner.js";
import { BullmqBroker } from "@/shared/messaging/bullmq/bullmq-broker.js";
import type { Message } from "@/shared/messaging/message.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { startApp, type TestApp } from "../../support/app.js";

@Injectable()
class Bell implements OnModuleInit {
  readonly rung: string[] = [];
  ticks = 0;

  constructor(
    private readonly jobs: Jobs,
    private readonly uow: UnitOfWork,
  ) {}

  onModuleInit(): void {
    this.jobs.receive("ring-bell", ({ subject }) => {
      this.rung.push(subject);
      return Promise.resolve();
    });
    this.jobs.receiveLong("walk-around", async ({ subject }) => {
      // Two transactions, one after the other. An open one would refuse the second organization.
      for (const organizationId of [randomUUID(), randomUUID()])
        // oxlint-disable-next-line no-await-in-loop
        await this.uow.runFor(organizationId, async () => Promise.resolve());
      this.rung.push(subject);
    });
    this.jobs.schedule({ name: "tick", pattern: "* * * * * *" }, () => {
      this.ticks += 1;
      return Promise.resolve();
    });
  }
}

@Module({ providers: [Bell] })
class BellModule {}

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ imports: [BellModule], schedules: true });
});
afterAll(async () => test.app.close());

const SOON = { timeout: 10_000 };
const messageFor = (subject: string, name = "ring-bell"): Message => ({
  specversion: "1.0",
  id: randomUUID(),
  type: `api.${name}`,
  source: "/api",
  subject,
  time: new Date().toISOString(),
  datacontenttype: "application/json",
  data: {},
});

it("does a job from the outbox", async () => {
  const uow = test.app.get(UnitOfWork);
  await uow.run(async () =>
    test.app
      .get(Outbox)
      .add({ kind: "job", name: "ring-bell", subject: "front door", data: {} }),
  );

  await vi.waitFor(() => {
    expect(test.app.get(Bell).rung).toContain("front door");
  }, SOON);
});

it("does the same message only once (ASYNC-TEST)", async () => {
  const broker = test.app.get(BullmqBroker);
  const twice = messageFor("twice");
  const { rung } = test.app.get(Bell);
  await broker.publish("job", twice);
  await vi.waitFor(() => {
    expect(rung).toContain("twice");
  }, SOON);
  await broker.publish("job", twice);
  await broker.publish("job", messageFor("the one after it"));

  await vi.waitFor(() => {
    expect(rung).toContain("the one after it");
  }, SOON);

  expect(rung.filter((subject) => subject === "twice")).toHaveLength(1);
});

it("holds no transaction during a long job", async () => {
  await test.app
    .get(BullmqBroker)
    .publish("job", messageFor("around the house", "walk-around"));

  await vi.waitFor(() => {
    expect(test.app.get(Bell).rung).toContain("around the house");
  }, SOON);
});

it("does work at fixed times", async () => {
  await vi.waitFor(() => {
    expect(test.app.get(Bell).ticks).toBeGreaterThan(1);
  }, SOON);
});

it("deletes messages that nobody needs any more, and those with a secret first", async () => {
  const uow = test.app.get(UnitOfWork);
  const old = (type: string, sent: string) =>
    uow.query(
      `insert into outbox (id, kind, type, subject, payload, created_at, processed_at)
       values ($1, 'job', $2, 'old', '{}', now(), now() - $3::interval)`,
      [randomUUID(), type, sent],
    );
  await uow.run(async () => {
    await old("api.ring-bell", "8 days");
    await old("api.ring-bell", "2 hours");
    await old("api.send-login-email", "2 hours");
    await old("api.send-account-invitation", "2 hours");
    await old("api.send-organization-invitation", "2 hours");
  });

  await test.app.get(MessageCleaner).clean();

  const left = await uow.run(async () =>
    uow.query("select type from outbox where subject = 'old'"),
  );
  expect(left).toEqual([{ type: "api.ring-bell" }]);
});
