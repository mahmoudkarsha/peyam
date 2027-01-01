import type { Abstract, Type } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { AppModule } from "@/app.module.js";
import { APP_OPTIONS, configureApp } from "@/configure-app.js";
import { EmailSender } from "@/shared/email/email-sender.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { RECEIVES_JOBS } from "@/shared/jobs/jobs.module.js";
import { Schedules } from "@/shared/jobs/schedules.js";
import { FakeEmailSender } from "./fake-email-sender.js";
import { FakeFileStorage } from "./fakes/fake-file-storage.js";
import { People } from "./people.js";
import { type Requests, requestsWith } from "./requests.js";

/** Something that a test puts in the place of a class. */
export interface Fake {
  readonly of: Abstract<unknown>;
  readonly value: object;
}

/** What a test can change about the app. */
export interface TestAppOptions {
  /** Modules that only exist in tests, such as the example area. */
  readonly imports?: readonly Type[];
  /** Whether the app does the jobs too, as without this. */
  readonly receives?: boolean;
  /**
   * Whether the clock starts work at fixed times. Without this it doesn't, or that work would write in the middle of another test. A test
   * of such work calls it directly.
   */
  readonly schedules?: boolean;
  /** Stand-ins for what the test isn't about: `test/support/fakes/`. */
  readonly fakes?: readonly Fake[];
}

/** The app of a test. */
export interface TestApp {
  readonly app: NestExpressApplication;
  readonly emails: FakeEmailSender;
  readonly people: People;
  /** Sends requests without a login, or with these headers. */
  readonly stranger: (headers?: Readonly<Record<string, string>>) => Requests;
}

/**
 * The app as it runs in production, with a fake for the emails and one for the file storage. Start one for each test file, and call `app.close()` after the tests:
 * the connection to the jobs belongs to the file, and ends with its app.
 */
export async function startApp({
  imports = [],
  receives = true,
  schedules = false,
  fakes = [],
}: TestAppOptions = {}): Promise<TestApp> {
  const emails = new FakeEmailSender();
  const builder = Test.createTestingModule({
    imports: [AppModule, ...imports],
  })
    .overrideProvider(EmailSender)
    .useValue(emails)
    .overrideProvider(FileStorage)
    .useValue(new FakeFileStorage())
    .overrideProvider(RECEIVES_JOBS)
    .useValue(receives);
  if (!schedules)
    builder
      .overrideProvider(Schedules)
      .useValue({ add: () => undefined } satisfies Schedules);
  for (const { of, value } of fakes)
    builder.overrideProvider(of).useValue(value);
  const module = await builder.compile();
  // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment -- Nest's options are a class, and are always given as an object
  const app = module.createNestApplication<NestExpressApplication>(APP_OPTIONS);
  configureApp(app);
  await app.init();
  return {
    app,
    emails,
    people: new People(app),
    stranger: (headers = {}) => requestsWith(app, headers),
  };
}
