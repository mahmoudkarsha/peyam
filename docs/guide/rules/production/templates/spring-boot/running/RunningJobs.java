package com.org.app.shared.running;

import java.time.Duration;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/** Measures jobs and messages, whatever library runs them (PROD-HEAVY-02). */
@Component
public class RunningJobs {

  private final RunningLimits limits;
  private final RunningTasks tasks;
  private final RunningMetrics metrics;
  private final Overload overload;
  private final Stopping stopping;

  RunningJobs(
      RunningLimits limits,
      RunningTasks tasks,
      RunningMetrics metrics,
      Overload overload,
      Stopping stopping) {
    this.limits = limits;
    this.tasks = tasks;
    this.metrics = metrics;
    this.overload = overload;
    this.stopping = stopping;
  }

  /** Returns whether a worker may take the next job or message (PROD-LOAD-03d). */
  public boolean mayTakeNext() {
    return !overload.isRefusing() && !stopping.hasBegun();
  }

  /**
   * Does the work of one job. It is in the list of running tasks, and logged when it is slow.
   *
   * @param name kind of the job, {@code export-orders}. Never an ID
   * @param jobId ID of this one job, for the log
   * @param attempt 1 for the first try
   * @param waited how long it waited in the queue
   * @param work the job itself
   * @return what the work returns
   */
  public <T> T run(String name, String jobId, int attempt, Duration waited, Supplier<T> work) {
    metrics.jobWaited(name, waited);
    RunningTask task = RunningTask.job(name, jobId, attempt, limits.slowJob());
    tasks.begin(task);
    String outcome = "failed";
    try {
      T result = work.get();
      outcome = "done";
      return result;
    } finally {
      tasks.leaveThread();
      tasks.end(task);
      // A job that is given back at a stop didn't fail
      if (!stopping.hasBegun() || "done".equals(outcome)) {
        metrics.jobEnded(name, outcome, task.age());
      }
    }
  }

  /**
   * Gives the running job its own number, when it is slow by design. The first line of such a job.
   *
   * @param duration only after this time is the job logged as slow
   */
  public void mayTake(Duration duration) {
    tasks
        .current()
        .filter(task -> task.kind() == RunningTask.Kind.JOB)
        .ifPresent(task -> task.mayTake(duration));
  }
}
