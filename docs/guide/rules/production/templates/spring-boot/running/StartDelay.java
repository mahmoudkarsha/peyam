package com.org.app.shared.running;

import java.util.concurrent.atomic.AtomicLong;

/**
 * Measures how late work starts: it starts an empty virtual thread, and looks when it runs.
 *
 * <p>Each request is such a thread. They wait for each other when calculations keep all processors
 * busy.
 */
class StartDelay {

  private static final long NOTHING_ASKED = 0;

  private final AtomicLong asked = new AtomicLong(NOTHING_ASKED);
  private final AtomicLong worst = new AtomicLong();

  /** Notes how long the last thread has been waiting, and starts another one if it ran. */
  void step() {
    long since = asked.get();
    if (since == NOTHING_ASKED) {
      ask();
    } else {
      note(since);
    }
  }

  /** Returns the longest delay in milliseconds since the last call. */
  int takeWorstMs() {
    return (int) (worst.getAndSet(0) / 1_000_000);
  }

  private void ask() {
    long now = System.nanoTime();
    asked.set(now);
    Thread.startVirtualThread(
        () -> {
          note(now);
          asked.set(NOTHING_ASKED);
        });
  }

  private void note(long since) {
    worst.accumulateAndGet(System.nanoTime() - since, Math::max);
  }
}
