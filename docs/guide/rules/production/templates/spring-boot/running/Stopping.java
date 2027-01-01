package com.org.app.shared.running;

import java.time.Duration;
import org.springframework.stereotype.Component;

/** Remembers that the app was asked to stop, and how it ends (PROD-STOP-01). */
@Component
public class Stopping {

  private volatile Long started;
  private volatile boolean doorClosed;
  private volatile int exitCode;

  /** Returns whether the app was asked to stop. */
  public boolean hasBegun() {
    return started != null;
  }

  Duration age() {
    Long since = started;
    return since == null ? Duration.ZERO : Duration.ofNanos(System.nanoTime() - since);
  }

  /**
   * Notes the moment. Only the first call counts.
   *
   * @param code the exit code of the app. With 1, Docker starts it again
   * @return whether this was the first call
   */
  synchronized boolean begin(int code) {
    if (started != null) {
      return false;
    }
    exitCode = code;
    started = System.nanoTime();
    return true;
  }

  int exitCode() {
    return exitCode;
  }

  /** Returns whether no new connection is accepted. From then on, each answer closes its own. */
  boolean isDoorClosed() {
    return doorClosed;
  }

  void doorIsClosed() {
    doorClosed = true;
  }
}
