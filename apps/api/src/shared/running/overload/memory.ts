import { readFileSync } from "node:fs";
import { getHeapStatistics, setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

const CGROUP = "/sys/fs/cgroup";
/** Cleaning up stops the app for a moment, so it takes at most a twentieth of the time. */
const PAUSE_PER_CLEANING = 20;

/** How full the memory is, without what nobody needs any more (PROD-LOAD-02c). */
export class Memory {
  private readonly collectGarbage = garbageCollector();
  private afterCleaning = 0;
  private nextCleaning = 0;

  /**
   * The used part, in percent.
   *
   * Used memory also has garbage in it that Node hasn't thrown away yet. So above `limit` it is thrown away first, and
   * what is left counts.
   */
  usedPercent(limit: number): number {
    const used = fullest();
    if (used < limit) return used;
    if (performance.now() >= this.nextCleaning) {
      const start = performance.now();
      // The thorough way takes three times as long, and also gives the empty memory back to the container at once.
      const flavor = containerPercent() >= limit ? "last-resort" : "regular";
      this.collectGarbage({ type: "major", execution: "sync", flavor });
      const end = performance.now();
      this.nextCleaning = end + (end - start) * PAUSE_PER_CLEANING;
      this.afterCleaning = fullest();
    }
    return this.afterCleaning;
  }
}

/**
 * Two things can get full. Node gives its heap, where the objects are, a limit of its own: about half of a container's
 * memory. Files, images and other buffers are outside of it, and can fill the container although the heap is small.
 */
function fullest(): number {
  const { used_heap_size: used, heap_size_limit: limit } = getHeapStatistics();
  return Math.round(Math.max((100 * used) / limit, containerPercent()));
}

/** What the container uses of its `mem_limit`. 0 without a limit, or outside a container. */
function containerPercent(): number {
  try {
    const limit = Number(readFileSync(`${CGROUP}/memory.max`, "utf8"));
    if (!Number.isFinite(limit)) return 0; // "max"
    const used = Number(readFileSync(`${CGROUP}/memory.current`, "utf8"));
    return (100 * (used - cachedFiles())) / limit;
  } catch {
    return 0;
  }
}

/** Files that Linux keeps in memory because there is room. It gives them up by itself when somebody needs it. */
function cachedFiles(): number {
  const lines = readFileSync(`${CGROUP}/memory.stat`, "utf8").matchAll(
    /^(?:in)?active_file (\d+)$/gm,
  );
  return [...lines].reduce((sum, [, bytes]) => sum + Number(bytes), 0);
}

/** Node has no function to clean up at once, unless V8 is asked for it. */
function garbageCollector(): CollectGarbage {
  setFlagsFromString("--expose-gc");
  return runInNewContext("gc") as CollectGarbage;
}

type CollectGarbage = (options: {
  type: "major";
  execution: "sync";
  flavor: "regular" | "last-resort";
}) => void;
