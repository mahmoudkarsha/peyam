import { Injectable, Module } from "@nestjs/common";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { startApp, type TestApp } from "../../support/app.js";
import {
  ExampleAreaModule,
  NoteShared,
} from "../../support/example-area/index.js";

class LampSwitched {
  constructor(readonly isOn: boolean) {}
}

/** Another area that wants to know. */
@Injectable()
class LampListener {
  readonly heard: {
    event: LampSwitched;
    organizationId: string | undefined;
  }[] = [];
  readonly shared: NoteShared[] = [];
  failures = 0;

  constructor(private readonly uow: UnitOfWork) {}

  @ListensTo(LampSwitched)
  handle(event: LampSwitched): void {
    const { organizationId } = this.uow;
    if (this.failures > 0) {
      this.failures -= 1;
      throw new Error("not now");
    }
    this.heard.push({ event, organizationId });
  }

  @ListensTo(NoteShared)
  see(event: NoteShared): void {
    this.shared.push(event);
  }
}

@Module({ providers: [LampListener] })
class LampModule {}

let test: TestApp;
let uow: UnitOfWork;
let events: EventPublisher;
let listener: LampListener;
beforeAll(async () => {
  test = await startApp({ imports: [LampModule, ExampleAreaModule] });
  uow = test.app.get(UnitOfWork);
  events = test.app.get(EventPublisher);
  listener = test.app.get(LampListener);
});
beforeEach(() => {
  listener.heard.length = 0;
  listener.failures = 0;
});
afterAll(async () => test.app.close());

const SOON = { timeout: 10_000 };

it("tells another area what a use case did", async () => {
  const mia = await test.people.member("owner");
  const written = await mia.post("/v1/notes", { title: "Hello" }).expect(201);
  const { id } = written.body as { id: string };

  await mia.post(`/v1/notes/${id}/share`).expect(200);

  // An event that the test file before left behind is delivered here: it belongs to another organization.
  const { organizationId } = mia;
  const ofMia = () =>
    listener.shared.filter((event) => event.organizationId === organizationId);
  await vi.waitFor(() => {
    expect(ofMia()).toMatchObject([{ noteId: id }]);
  }, SOON);
});

describe("an event that must not get lost", () => {
  it("arrives after the change was saved, for the same organization", async () => {
    const organizationId = await test.people.organization();

    await uow.runFor(organizationId, async () => {
      await events.publishReliably([new LampSwitched(true)]);
      expect(listener.heard).toEqual([]);
    });

    await vi.waitFor(() => {
      expect(listener.heard).toEqual([
        { event: { isOn: true }, organizationId },
      ]);
    }, SOON);
  });

  it("never arrives when the change wasn't saved", async () => {
    const work = uow.run(async () => {
      await events.publishReliably([new LampSwitched(false)]);
      throw new Error("too late");
    });
    await expect(work).rejects.toThrow("too late");
    await uow.run(async () => events.publishReliably([new LampSwitched(true)]));

    await vi.waitFor(() => {
      expect(listener.heard).toHaveLength(1);
    }, SOON);

    expect(listener.heard[0]?.event.isOn).toBe(true);
  });

  it("starts work in another part, which counts a reader", async () => {
    const owner = await test.people.member("owner");
    const written = await owner.post("/v1/notes", { title: "For everybody" });
    const { id } = written.body as { id: string };

    await owner.post(`/v1/notes/${id}/share`).expect(200);

    await vi.waitFor(async () => {
      const answer = await owner.get(`/v1/notes/${id}`);
      expect(answer.body).toMatchObject({ status: "SHARED", readerCount: 1 });
    }, SOON);
  });
});

describe("an event that may be missed", () => {
  it("arrives at once", async () => {
    await events.publish([new LampSwitched(true)]);

    expect(listener.heard).toHaveLength(1);
  });

  it("changes nothing for the sender when a listener fails", async () => {
    listener.failures = 1;

    await expect(
      events.publish([new LampSwitched(true)]),
    ).resolves.toBeUndefined();
  });
});
