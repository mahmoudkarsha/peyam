package com.org.app.shared.running;

import com.github.kagkarlsson.scheduler.event.ExecutionChain;
import com.github.kagkarlsson.scheduler.event.ExecutionInterceptor;
import com.github.kagkarlsson.scheduler.task.CompletionHandler;
import com.github.kagkarlsson.scheduler.task.Execution;
import com.github.kagkarlsson.scheduler.task.ExecutionContext;
import com.github.kagkarlsson.scheduler.task.TaskInstance;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Component;

/** Measures the jobs of db-scheduler. For apps with {@code async.jobs: database}. */
@Component
class DbSchedulerJobs implements ExecutionInterceptor {

  private final RunningJobs jobs;

  DbSchedulerJobs(RunningJobs jobs) {
    this.jobs = jobs;
  }

  @Override
  public CompletionHandler<?> execute(
      TaskInstance<?> job, ExecutionContext context, ExecutionChain chain) {
    Execution execution = context.getExecution();
    return jobs.<CompletionHandler<?>>run(
        job.getTaskName(),
        job.getId(),
        execution.consecutiveFailures + 1,
        Duration.between(execution.getExecutionTime(), Instant.now()),
        () -> chain.proceed(job, context));
  }
}
