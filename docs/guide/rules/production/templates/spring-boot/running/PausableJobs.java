package com.org.app.shared.running;

/** Something that takes jobs or messages, and can stop taking them for a while. */
public interface PausableJobs {

  /** Takes nothing new. What is running goes on. */
  void pause();

  /** Takes jobs again. */
  void resume();
}
