package com.org.app.shared.running;

import com.github.kagkarlsson.scheduler.Scheduler;
import org.springframework.stereotype.Component;

/** Pauses db-scheduler. For apps with {@code async.jobs: database}. */
@Component
class DbSchedulerPause implements PausableJobs {

  private final Scheduler scheduler;

  DbSchedulerPause(Scheduler scheduler) {
    this.scheduler = scheduler;
  }

  @Override
  public void pause() {
    scheduler.pause();
  }

  @Override
  public void resume() {
    scheduler.resume();
  }
}
