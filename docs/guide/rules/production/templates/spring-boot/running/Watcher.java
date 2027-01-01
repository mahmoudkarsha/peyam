package com.org.app.shared.running;

import java.time.Duration;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Looks at the app once a second, from a thread of its own that no request can block. */
@Component
class Watcher {

  private static final Logger log = LoggerFactory.getLogger(Watcher.class);
  private static final long STEP_MS = 100;
  private static final int STEPS_PER_LOOK = 10;

  /** After the open requests were cut. With their 20 seconds, it is less than Docker's 30. */
  private static final Duration LEAVE = Duration.ofSeconds(5);

  private final RunningLimits limits;
  private final RunningTasks tasks;
  private final Overload overload;
  private final Stopping stopping;
  private final CleanStop cleanStop;
  private final MemoryUse memory;
  private final List<PausableJobs> jobs;
  private final StartDelay delay = new StartDelay();
  private boolean hasPausedJobs;
  private boolean hasReportedStop;

  Watcher(
      RunningLimits limits,
      RunningTasks tasks,
      Overload overload,
      Stopping stopping,
      CleanStop cleanStop,
      MemoryUse memory,
      List<PausableJobs> jobs) {
    this.limits = limits;
    this.tasks = tasks;
    this.overload = overload;
    this.stopping = stopping;
    this.cleanStop = cleanStop;
    this.memory = memory;
    this.jobs = jobs;
  }

  /** Starts watching. The thread ends with the process. */
  @EventListener(ApplicationReadyEvent.class)
  void start() {
    Thread.ofPlatform().daemon().name("running-watcher").start(this::watch);
  }

  private void watch() {
    for (int step = 0; !Thread.currentThread().isInterrupted(); step++) {
      try {
        Thread.sleep(STEP_MS);
        delay.step();
        pauseJobsIfNeeded();
        watchStop();
        if (step % STEPS_PER_LOOK == 0) {
          look();
        }
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      } catch (RuntimeException e) {
        log.error("looking at the app failed", e);
      }
    }
  }

  private void look() {
    int limit = limits.memoryPercent() - (overload.isRefusing() ? 10 : 0);
    int memoryPercent = memory.percent(limit);
    overload.look(new Overload.Readings(memoryPercent, delay.takeWorstMs(), tasks.openRequests()));
    tasks.newSlowJobs().forEach(Watcher::reportSlowJob);
    overload.leaking().ifPresent(age -> restart(memoryPercent, age));
  }

  /** Takes no jobs while the app refuses requests or stops (PROD-LOAD-03d). */
  private void pauseJobsIfNeeded() {
    boolean shouldPause = overload.isRefusing() || stopping.hasBegun();
    if (shouldPause != hasPausedJobs) {
      hasPausedJobs = shouldPause;
      jobs.forEach(shouldPause ? PausableJobs::pause : PausableJobs::resume);
    }
  }

  private void restart(int memoryPercent, Duration age) {
    if (stopping.hasBegun()) {
      return;
    }
    log.atError()
        .addKeyValue("event.name", "app.memory_leak")
        .addKeyValue("memoryPercent", memoryPercent)
        .addKeyValue("durationSeconds", age.toSeconds())
        .log("memory stays full without load, the app restarts");
    cleanStop.stop(1);
  }

  /** Reports what isn't finished in time, and ends an app that hangs. */
  private void watchStop() {
    if (!hasReportedStop && stopping.age().compareTo(limits.stopTimeout()) > 0) {
      hasReportedStop = true;
      reportUnfinished();
      tasks.interruptAll();
    }
    if (stopping.age().compareTo(limits.stopTimeout().plus(LEAVE)) > 0) {
      Runtime.getRuntime().halt(stopping.exitCode());
    }
  }

  private void reportUnfinished() {
    if (tasks.isEmpty()) {
      return;
    }
    log.atWarn()
        .addKeyValue("event.name", "app.stop_incomplete")
        .addKeyValue("openRequests", tasks.openRequests())
        .addKeyValue("runningTasks", tasks.summary())
        .log("app stops before everything is finished");
  }

  private static void reportSlowJob(RunningTask job) {
    log.atWarn()
        .addKeyValue("event.name", "job.slow")
        .addKeyValue("job", job.name())
        .addKeyValue("jobId", job.jobId())
        .addKeyValue("attempt", job.attempt())
        .addKeyValue("durationMs", job.age().toMillis())
        .log("job is slow");
  }
}
