package com.org.app.shared.running;

import java.time.Duration;
import java.util.function.Supplier;

/** One request or one job that is running, with its start. */
final class RunningTask {

  /** What it is. The name is also its field in the log. */
  enum Kind {
    ROUTE("route"),
    JOB("job");

    private final String field;

    Kind(String field) {
      this.field = field;
    }

    String field() {
      return field;
    }
  }

  private final Kind kind;
  private final Supplier<String> name;
  private final String jobId;
  private final int attempt;
  private final Thread thread = Thread.currentThread();
  private final long started = System.nanoTime();
  private volatile Duration slowAfter;

  private RunningTask(
      Kind kind, Supplier<String> name, String jobId, int attempt, Duration slowAfter) {
    this.kind = kind;
    this.name = name;
    this.jobId = jobId;
    this.attempt = attempt;
    this.slowAfter = slowAfter;
  }

  /** The route is only known after Spring has looked it up, so it is asked for when needed. */
  static RunningTask request(Supplier<String> route) {
    return new RunningTask(Kind.ROUTE, route, "", 1, null);
  }

  static RunningTask job(String name, String jobId, int attempt, Duration slowAfter) {
    return new RunningTask(Kind.JOB, () -> name, jobId, attempt, slowAfter);
  }

  Kind kind() {
    return kind;
  }

  String name() {
    return name.get();
  }

  String jobId() {
    return jobId;
  }

  int attempt() {
    return attempt;
  }

  /** Returns its name in the list of running tasks. */
  String group() {
    return kind == Kind.JOB ? "job " + name() : name();
  }

  Duration age() {
    return Duration.ofNanos(System.nanoTime() - started);
  }

  void mayTake(Duration duration) {
    slowAfter = duration;
  }

  /** Says once that the job has become slow. */
  boolean becameSlow() {
    Duration limit = slowAfter;
    if (limit == null || age().compareTo(limit) <= 0) {
      return false;
    }
    slowAfter = null;
    return true;
  }

  /** Ends the work, if it listens to interruptions, as waiting for a database or a network does. */
  void interrupt() {
    thread.interrupt();
  }
}
