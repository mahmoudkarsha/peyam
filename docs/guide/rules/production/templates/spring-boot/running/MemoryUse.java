package com.org.app.shared.running;

import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryUsage;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Measures how full the memory is.
 *
 * <p>Java keeps objects that nobody needs until it is time for a garbage collection, and memory
 * that is free for later. So an idle app can look full. Above the limit, the garbage is collected
 * first, and what is left counts.
 */
@Component
class MemoryUse {

  private static final Path CGROUP = Path.of("/sys/fs/cgroup");

  /** Linux takes these back by itself: copies of files, and lists that it can build again. */
  private static final Set<String> GIVEN_BACK =
      Set.of("active_file", "inactive_file", "slab_reclaimable");

  /** A collection stops the app for a moment, so it takes at most a twentieth of the time. */
  private static final int PAUSE_PER_COLLECTION = 20;

  private long nextCollection = System.nanoTime();
  private int afterCollection;

  /**
   * Returns the used part of the heap or of the container in percent, whichever is fuller.
   *
   * @param limit garbage is only collected at this percentage or above
   */
  int percent(int limit) {
    int used = fullest();
    if (used < limit) {
      return used;
    }
    if (System.nanoTime() - nextCollection >= 0) {
      collectGarbage();
    }
    return afterCollection;
  }

  private void collectGarbage() {
    long start = System.nanoTime();
    // Java measures old objects only at a full collection, and does none before the heap is full.
    System.gc(); // NOPMD DoNotCallGarbageCollectionExplicitly - only when the memory looks full
    long end = System.nanoTime();
    nextCollection = end + (end - start) * PAUSE_PER_COLLECTION;
    afterCollection = fullest();
  }

  private static int fullest() {
    MemoryUsage heap = ManagementFactory.getMemoryMXBean().getHeapMemoryUsage();
    return Math.max(percentOf(heap.getUsed(), heap.getMax()), containerPercent(heap));
  }

  /** Counts the container without the free part of the heap, or 0 without a memory limit. */
  private static int containerPercent(MemoryUsage heap) {
    try {
      String limit = Files.readString(CGROUP.resolve("memory.max")).strip();
      if ("max".equals(limit)) {
        return 0;
      }
      long used = Long.parseLong(Files.readString(CGROUP.resolve("memory.current")).strip());
      long freeHeap = heap.getCommitted() - heap.getUsed();
      return percentOf(Math.max(used - givenBack() - freeHeap, 0), Long.parseLong(limit));
    } catch (IOException noContainer) {
      return 0;
    }
  }

  private static long givenBack() throws IOException {
    try (var lines = Files.lines(CGROUP.resolve("memory.stat"))) {
      return lines
          .map(line -> line.split(" "))
          .filter(line -> GIVEN_BACK.contains(line[0]))
          .mapToLong(line -> Long.parseLong(line[1]))
          .sum();
    }
  }

  private static int percentOf(long part, long whole) {
    return Math.round(100f * part / whole);
  }
}
