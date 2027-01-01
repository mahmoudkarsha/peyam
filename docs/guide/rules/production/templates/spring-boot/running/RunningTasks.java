package com.org.app.shared.running;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

/** Knows every request and job that is running (PROD-HEAVY-05). */
@Component
public class RunningTasks {

  private static final int MOST_GROUPS = 20;

  private final Set<RunningTask> tasks = ConcurrentHashMap.newKeySet();
  private final AtomicInteger requests = new AtomicInteger();
  private final ThreadLocal<RunningTask> current = new ThreadLocal<>();

  /** Adds a task that the current thread works on. */
  void begin(RunningTask task) {
    tasks.add(task);
    if (task.kind() == RunningTask.Kind.ROUTE) {
      requests.incrementAndGet();
    }
    current.set(task);
  }

  /** Says that the current thread is done with its task, which may go on elsewhere. */
  void leaveThread() {
    current.remove();
  }

  void end(RunningTask task) {
    if (tasks.remove(task) && task.kind() == RunningTask.Kind.ROUTE) {
      requests.decrementAndGet();
    }
  }

  /** Returns the request or job that the calling code belongs to. */
  Optional<RunningTask> current() {
    return Optional.ofNullable(current.get());
  }

  int openRequests() {
    return requests.get();
  }

  boolean isEmpty() {
    return tasks.isEmpty();
  }

  List<RunningTask> newSlowJobs() {
    return tasks.stream().filter(RunningTask::becameSlow).toList();
  }

  /** Ends what is still running. A request then answers with an error, and a job is given back. */
  void interruptAll() {
    tasks.forEach(RunningTask::interrupt);
  }

  /** Groups the tasks by name for the log, the group with the oldest one first. */
  List<Map<String, Object>> summary() {
    Map<String, Integer> counts = new LinkedHashMap<>();
    Map<String, Long> oldest = new LinkedHashMap<>();
    tasks.stream()
        .sorted(Comparator.comparing(RunningTask::age).reversed())
        .forEach(
            task -> {
              String group = task.group();
              counts.merge(group, 1, Integer::sum);
              oldest.putIfAbsent(group, task.age().toSeconds());
            });
    return counts.entrySet().stream()
        .limit(MOST_GROUPS)
        .map(entry -> line(entry.getKey(), entry.getValue(), oldest.get(entry.getKey())))
        .toList();
  }

  private static Map<String, Object> line(String name, int count, long oldestSeconds) {
    Map<String, Object> line = new LinkedHashMap<>();
    line.put("name", name);
    line.put("count", count);
    line.put("oldestSeconds", oldestSeconds);
    return line;
  }
}
