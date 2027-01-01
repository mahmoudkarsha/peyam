package com.org.app.shared.running;

import java.time.Duration;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Decides when the app refuses requests, and when it accepts them again (PROD-LOAD-02).
 *
 * <p>It refuses above one limit, and accepts again below a lower one. With only one limit, it would
 * change every second.
 */
@Component
public class Overload {

  /** What the app sees when it looks at itself. */
  record Readings(int memoryPercent, int delayMs, int openRequests) {}

  /** One time of refusing. The moments are from {@link System#nanoTime()}. */
  private static final class Refusal {
    private final long started = System.nanoTime();
    private long refused;
    private Long calmSince;
    private Long fullSince;
  }

  private static final Logger log = LoggerFactory.getLogger(Overload.class);

  /** One late start can be one long calculation, which is over. Two in a row are load. */
  private static final int LATE_LOOKS = 2;

  private final RunningLimits limits;
  private final RunningTasks tasks;
  private final RunningMetrics metrics;
  private Readings last = new Readings(0, 0, 0);
  private int lateLooks;
  private volatile Refusal refusal;

  Overload(RunningLimits limits, RunningTasks tasks, RunningMetrics metrics) {
    this.limits = limits;
    this.tasks = tasks;
    this.metrics = metrics;
    metrics.showOverload(this::isRefusing);
  }

  /** Returns whether new requests and jobs have to wait. */
  public boolean isRefusing() {
    return refusal != null;
  }

  /** Decides again, with new readings. The watcher calls it once a second. */
  synchronized void look(Readings readings) {
    last = readings;
    lateLooks = readings.delayMs() > limits.delayMs() ? lateLooks + 1 : 0;
    if (refusal == null) {
      reasonToRefuse(readings).ifPresent(reason -> begin(reason, readings));
    } else {
      endIfCalm(refusal, readings);
    }
  }

  /** Decides about one new request, and counts it if it is refused. */
  boolean refusesRequest() {
    int open = tasks.openRequests();
    if (refusal == null && open < limits.openRequests()) {
      return false;
    }
    synchronized (this) {
      if (refusal == null) {
        begin("open_requests", new Readings(last.memoryPercent(), last.delayMs(), open));
      }
      refusal.refused++;
    }
    metrics.requestRefused();
    return true;
  }

  /** Returns how long the memory has been full without load, once it is time for a restart. */
  synchronized Optional<Duration> leaking() {
    if (refusal == null
        || refusal.fullSince == null
        || last.openRequests() >= limits.leakOpenRequests()) {
      return Optional.empty();
    }
    return Optional.of(since(refusal.fullSince)).filter(age -> age.compareTo(limits.leak()) >= 0);
  }

  private Optional<String> reasonToRefuse(Readings readings) {
    if (readings.memoryPercent() > limits.memoryPercent()) {
      return Optional.of("memory");
    }
    if (lateLooks >= LATE_LOOKS) {
      return Optional.of("delay");
    }
    return readings.openRequests() > limits.openRequests()
        ? Optional.of("open_requests")
        : Optional.empty();
  }

  private void begin(String reason, Readings readings) {
    refusal = new Refusal();
    noteMemory(refusal, readings);
    log.atWarn()
        .addKeyValue("event.name", "app.overloaded")
        .addKeyValue("reason", reason)
        .addKeyValue("memoryPercent", readings.memoryPercent())
        .addKeyValue("delayMs", readings.delayMs())
        .addKeyValue("openRequests", readings.openRequests())
        .addKeyValue("runningTasks", tasks.summary())
        .log("app is overloaded and refuses requests");
  }

  private void endIfCalm(Refusal current, Readings readings) {
    noteMemory(current, readings);
    if (!isCalm(readings)) {
      current.calmSince = null;
    } else if (current.calmSince == null) {
      current.calmSince = System.nanoTime();
    } else if (since(current.calmSince).compareTo(limits.calm()) >= 0) {
      refusal = null;
      log.atInfo()
          .addKeyValue("event.name", "app.recovered")
          .addKeyValue("refusedRequests", current.refused)
          .addKeyValue("durationSeconds", since(current.started).toSeconds())
          .log("app accepts requests again");
    }
  }

  private boolean isCalm(Readings readings) {
    return hasRoom(readings)
        && readings.delayMs() < limits.delayMs() / 5.0
        && readings.openRequests() < limits.openRequests() * 0.75;
  }

  private boolean hasRoom(Readings readings) {
    return readings.memoryPercent() < limits.memoryPercent() - 10;
  }

  /** Remembers since when the memory is full, until it is below the lower limit. */
  private void noteMemory(Refusal current, Readings readings) {
    if (hasRoom(readings)) {
      current.fullSince = null;
    } else if (current.fullSince == null && readings.memoryPercent() > limits.memoryPercent()) {
      current.fullSince = System.nanoTime();
    }
  }

  private static Duration since(long moment) {
    return Duration.ofNanos(System.nanoTime() - moment);
  }
}
