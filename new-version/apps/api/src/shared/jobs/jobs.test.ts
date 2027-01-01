import { describe, expect, it, vi } from "vitest";
import type { Broker } from "@/shared/messaging/broker.js";
import type { Inbox } from "@/shared/messaging/inbox.js";
import { NOT_WATCHED } from "@/shared/messaging/job-watch.js";
import { Jobs } from "./jobs.js";

const work = async () => Promise.resolve();

/** The jobs of a process that receives them or not, and what it was asked to do. */
function jobsOf(receives: boolean) {
  const subscribe = vi.fn();
  const add = vi.fn();
  const subscribeLong = vi.fn();
  const jobs = new Jobs({
    inbox: { subscribe } as unknown as Inbox,
    broker: { subscribe: subscribeLong } as unknown as Broker,
    watch: NOT_WATCHED,
    schedules: { add },
    receives,
  });
  jobs.receive("ring-bell", work, { concurrency: 2 });
  jobs.schedule({ name: "tick", pattern: "* * * * *" }, work);
  jobs.receiveLong("walk-around", work);
  return { jobs, subscribe, subscribeLong, add };
}

describe("Jobs", () => {
  it("does jobs and work at fixed times", () => {
    const { subscribe, subscribeLong, add } = jobsOf(true);

    expect(subscribe).toHaveBeenCalledExactlyOnceWith(
      {
        kind: "job",
        receiver: "ring-bell",
        types: ["api.ring-bell"],
        concurrency: 2,
      },
      expect.any(Function),
    );
    expect(subscribeLong).toHaveBeenCalledOnce();
    expect(add).toHaveBeenCalledOnce();
  });

  it.each([true, false])(
    "lets no two features do jobs of the same name: receives %s",
    (receives) => {
      const { jobs } = jobsOf(receives);

      expect(() => {
        jobs.receiveLong("ring-bell", work);
      }).toThrow("ring-bell");
      expect(() => {
        jobs.receive("walk-around", work);
      }).toThrow("walk-around");
    },
  );

  it("does nothing in a process that leaves them to another one", () => {
    const { subscribe, subscribeLong, add } = jobsOf(false);

    expect(subscribe).not.toHaveBeenCalled();
    expect(subscribeLong).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });
});
