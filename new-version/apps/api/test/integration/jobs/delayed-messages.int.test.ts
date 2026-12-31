import { randomUUID } from "node:crypto";
import { Injectable, Module, type OnModuleInit } from "@nestjs/common";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import { MessageCleaner } from "@/shared/jobs/message-cleaner.js";
import type { Message } from "@/shared/messaging/message.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { startApp, type TestApp } from "../../support/app.js";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SOON = { timeout: 10_000 };

@Injectable()
class Alarm implements OnModuleInit {
  readonly rang: { message: Message; at: number }[] = [];

  constructor(private readonly jobs: Jobs) {}

  onModuleInit(): void {
    this.jobs.receive("sound-alarm", (message) => {
      this.rang.push({ message, at: Date.now() });
      return Promise.resolve();
    });
  }

  of(subject: string) {
    return this.rang.filter(({ message }) => message.subject === subject);
  }
}

@Module({ providers: [Alarm] })
class AlarmModule {}

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ imports: [AlarmModule] });
});
afterAll(async () => test.app.close());

const add = async (subject: string, sendAt?: Date) =>
  test.app.get(UnitOfWork).run(async () =>
    test.app.get(Outbox).add({
      kind: "job",
      name: "sound-alarm",
      subject,
      data: {},
      ...(sendAt === undefined ? {} : { sendAt }),
    }),
  );
const rowOf = async (subject: string) => {
  const uow = test.app.get(UnitOfWork);
  const [row] = await uow.run(async () =>
    uow.query<{ processed_at: Date | null }>(
      "select processed_at from outbox where subject = $1",
      [subject],
    ),
  );
  return row;
};

it("sends a message when its time comes, and not before", async () => {
  const subject = randomUUID();
  const sendAt = new Date(Date.now() + 2000);
  await add(subject, sendAt);
  await add(`${subject} now`);
  const alarm = test.app.get(Alarm);
  await vi.waitFor(() => {
    expect(alarm.of(`${subject} now`)).toHaveLength(1);
  }, SOON);
  expect(alarm.of(subject)).toHaveLength(0);

  await vi.waitFor(() => {
    expect(alarm.of(subject)).toHaveLength(1);
  }, SOON);

  const [rang] = alarm.of(subject);
  expect(rang?.at).toBeGreaterThanOrEqual(sendAt.getTime() - 100);
  expect(rang?.message.time).toBe(sendAt.toISOString());
});

it("sends at once a message whose time is over", async () => {
  const subject = randomUUID();
  await add(subject, new Date(Date.now() - 60_000));

  await vi.waitFor(() => {
    expect(test.app.get(Alarm).of(subject)).toHaveLength(1);
  }, SOON);
});

it("keeps a message that waits 30 days through the cleaning, and sends it once when it is due", async () => {
  const subject = randomUUID();
  await add(subject, new Date(Date.now() + THIRTY_DAYS_MS));
  await test.app.get(MessageCleaner).clean();
  expect(await rowOf(subject)).toEqual({ processed_at: null });
  expect(test.app.get(Alarm).of(subject)).toHaveLength(0);

  // As if the 30 days were over.
  const uow = test.app.get(UnitOfWork);
  await uow.run(async () =>
    uow.query("update outbox set try_at = now() where subject = $1", [subject]),
  );

  await vi.waitFor(() => {
    expect(test.app.get(Alarm).of(subject)).toHaveLength(1);
  }, SOON);
  expect((await rowOf(subject))?.processed_at).not.toBeNull();
});

it("saves no timer when the change is undone", async () => {
  const subject = randomUUID();
  const undone = test.app.get(UnitOfWork).run(async () => {
    await add(subject, new Date(Date.now() + 1000));
    throw new Error("undone");
  });

  await expect(undone).rejects.toThrow("undone");
  expect(await rowOf(subject)).toBeUndefined();
});
