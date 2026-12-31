import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { DeletionRequests } from "@/contexts/organizations/features/data-deletion/application/deletion-requests.js";
import { PurgeDeletedData } from "@/contexts/organizations/features/data-deletion/application/purge-deleted-data.js";
import {
  type DataOwner,
  DataOwners,
  type Purged,
} from "@/contexts/organizations/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import {
  deletedAgo,
  deletionsOf,
  gone,
  purge,
} from "../../../support/organizations/deletions.js";
import type { Member } from "../../../support/people.js";

let test: TestApp;
beforeAll(async () => {
  // Without a worker, so that only the passes of the tests do something.
  test = await startApp({ receives: false });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await test.app.close();
});

/** Owners in place of the real ones, which only know the deletions of one organization. */
function owners(organizationId: string, ...fakes: DataOwner[]) {
  vi.spyOn(test.app.get(DataOwners), "all").mockReturnValue(
    fakes.map((owner) => ({
      ...owner,
      purge: async (id: string, ageMs: number) =>
        id === organizationId
          ? owner.purge(id, ageMs)
          : { removed: 0, waiting: false },
    })),
  );
}

/** Has so many rows, and removes two of them in a step. */
function owner(name: string, rows: number, more: Partial<DataOwner> = {}) {
  const seen = { left: rows, steps: 0 };
  const fake: DataOwner = {
    name,
    purge: async (): Promise<Purged> => {
      const removed = Math.min(seen.left, 2);
      seen.left -= removed;
      seen.steps += 1;
      return Promise.resolve({ removed, waiting: false });
    },
    ...more,
  };
  return { fake, seen };
}

const broken = (name: string, message = "storage down"): DataOwner => ({
  name,
  purge: async () => Promise.reject(new Error(message)),
});

/** The organization is gone, and its data waits for so many minutes already. */
async function removed({ organizationId, ...who }: Member, minutes = 20) {
  await who.delete(`/v1/organizations/${organizationId}`).expect(204);
  await gone(test, organizationId);
  await deletedAgo(organizationId, minutes);
}

describe("a pass", () => {
  it("goes on in steps until nothing is left", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    const { fake, seen } = owner("a", 5);
    owners(mia.organizationId, fake);

    await purge(test);

    // Three steps with rows, and the one that finds nothing.
    expect(seen).toEqual({ left: 0, steps: 4 });
    const [row] = await deletionsOf(mia.organizationId);
    expect(row?.completed_at).not.toBeNull();
  });

  it("does nothing when it runs again", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    const { fake, seen } = owner("a", 1);
    owners(mia.organizationId, fake);
    await purge(test);
    const before = seen.steps;

    await purge(test);

    expect(seen.steps).toBe(before);
  });

  it("waits 15 minutes, but not with what may start at once", async () => {
    const mia = await test.people.member("owner");
    await removed(mia, 0);
    const early = owner("early", 1, { startsAtOnce: true });
    const late = owner("late", 1);
    owners(mia.organizationId, early.fake, late.fake);

    await purge(test);
    expect(early.seen.steps).toBeGreaterThan(0);
    expect(late.seen.steps).toBe(0);
    const [open] = await deletionsOf(mia.organizationId);
    expect(open).toMatchObject({ completed_at: null, last_error: null });

    await deletedAgo(mia.organizationId, 15);
    await purge(test);
    expect(late.seen.steps).toBeGreaterThan(0);
    const [done] = await deletionsOf(mia.organizationId);
    expect(done?.completed_at).not.toBeNull();
  });

  it("stays open while something waits", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    let isRunning = true;
    owners(mia.organizationId, {
      name: "runs",
      purge: async () => Promise.resolve({ removed: 0, waiting: isRunning }),
    });

    await purge(test);
    const [open] = await deletionsOf(mia.organizationId);
    expect(open?.completed_at).toBeNull();

    isRunning = false;
    await purge(test);
    const [done] = await deletionsOf(mia.organizationId);
    expect(done?.completed_at).not.toBeNull();
  });
});

describe("what fails", () => {
  it("stops no other owner and no other deletion, and is noted", async () => {
    const [mia, tom] = [
      await test.people.member("owner"),
      await test.people.member("owner"),
    ];
    await removed(mia);
    await removed(tom);
    const good = owner("good", 1);
    const fails = async (id: string) =>
      id === mia.organizationId
        ? Promise.reject(new Error("storage down"))
        : Promise.resolve({ removed: 0, waiting: false });
    vi.spyOn(test.app.get(DataOwners), "all").mockReturnValue([
      { name: "files", purge: fails },
      good.fake,
    ]);

    await purge(test);

    expect(good.seen.left).toBe(0);
    expect(await deletionsOf(mia.organizationId)).toMatchObject([
      { completed_at: null, last_error: "files: storage down" },
    ]);
    const [other] = await deletionsOf(tom.organizationId);
    expect(other?.completed_at).not.toBeNull();

    owners(mia.organizationId, good.fake);
    await purge(test);
    const [row] = await deletionsOf(mia.organizationId);
    expect(row?.completed_at).not.toBeNull();
    expect(row?.last_error).toBeNull();
  });

  it("is told to the operators when it takes longer than a day", async () => {
    const mia = await test.people.member("owner");
    await removed(mia, 25 * 60);
    owners(mia.organizationId, broken("files"));
    await purge(test);
    const work = test.app.get(PurgeDeletedData);
    const { logger } = work as unknown as { logger: { error: () => void } };
    const logged = vi.spyOn(logger, "error");

    await work.reportOverdue();

    expect(logged).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: mia.organizationId,
        lastError: "files: storage down",
      }),
      expect.stringContaining("still not removed"),
    );
  });

  it("notes nothing that a database error says about a value", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    const error = Object.assign(new Error("Key (email)=(ana@example.test)"), {
      severity: "ERROR",
      code: "23503",
    });
    owners(mia.organizationId, {
      name: "users",
      purge: async () => Promise.reject(error),
    });

    await purge(test);

    const [row] = await deletionsOf(mia.organizationId);
    expect(row?.last_error).toContain("23503");
    expect(row?.last_error).not.toContain("ana@");
  });
});

describe("several workers", () => {
  it("never work on the same deletion at once", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    let [atOnce, most] = [0, 0];
    owners(mia.organizationId, {
      name: "slow",
      purge: async () => {
        atOnce += 1;
        most = Math.max(most, atOnce);
        await new Promise((resolve) => setTimeout(resolve, 100));
        atOnce -= 1;
        return { removed: 0, waiting: false };
      },
    });

    await Promise.all([purge(test), purge(test), purge(test)]);

    expect(most).toBe(1);
  });

  it("go on with what one left in the middle, once its time is over", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    const { fake, seen } = owner("a", 1);
    owners(mia.organizationId, fake);
    const claimed = async (minutes: number) =>
      asOwner(
        mia.organizationId,
        `update organizations.deletions set claim_expires_at = now() + make_interval(mins => $2)
         where organization_id = $1`,
        [mia.organizationId, minutes],
      );

    await claimed(4);
    await purge(test);
    expect(seen.steps).toBe(0);

    await claimed(-1);
    await purge(test);
    expect(seen.left).toBe(0);
  });

  it("don't write over what the next one did, when one was too slow", async () => {
    const mia = await test.people.member("owner");
    await removed(mia);
    owners(mia.organizationId, {
      name: "slow",
      purge: async () => {
        await asOwner(
          mia.organizationId,
          `update organizations.deletions set claim_expires_at = null, completed_at = now()
           where organization_id = $1`,
          [mia.organizationId],
        );
        return { removed: 0, waiting: true };
      },
    });

    await purge(test);

    const [row] = await deletionsOf(mia.organizationId);
    expect(row?.completed_at).not.toBeNull();
  });
});

describe("an organization that exists", () => {
  it("is never emptied", async () => {
    const mia = await test.people.member("owner");
    await test.app
      .get(DeletionRequests)
      .note(mia.organizationId, new Date(Date.now() - 2 * 60 * 60_000));
    const { fake, seen } = owner("a", 1);
    owners(mia.organizationId, fake);

    await purge(test);

    expect(seen.steps).toBe(0);
    const [row] = await deletionsOf(mia.organizationId);
    expect(row?.completed_at).not.toBeNull();
    expect(row?.last_error).toContain("it exists");
    await mia.get("/v1/audit-log-entries").expect(200);
  });
});
