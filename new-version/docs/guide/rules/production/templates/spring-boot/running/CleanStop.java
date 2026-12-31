package com.org.app.shared.running;

import java.lang.reflect.Proxy;
import java.time.Duration;
import org.apache.coyote.AbstractProtocol;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.tomcat.TomcatWebServer;
import org.springframework.boot.web.server.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Stops the app cleanly when Docker asks for it (PROD-STOP-01).
 *
 * <p>Spring does most of it: it waits for the open requests, and closes the connections. This adds
 * what it doesn't. Connections that Caddy keeps for later stay open for a moment, because Tomcat
 * would drop a request that is just arriving on one. And the exit code is 0, not Java's 143.
 */
@Component
class CleanStop {

  private static final Logger log = LoggerFactory.getLogger(CleanStop.class);
  private static final Duration QUIET = Duration.ofSeconds(1);

  private final ServletWebServerApplicationContext context;
  private final Stopping stopping;

  CleanStop(ServletWebServerApplicationContext context, Stopping stopping) {
    this.context = context;
    this.stopping = stopping;
  }

  /** Takes over Docker's signal, once the app has started. */
  @EventListener(ApplicationReadyEvent.class)
  void listen() {
    try {
      onTerminate(() -> stop(0));
    } catch (ReflectiveOperationException e) {
      log.warn("can't listen to the stop signal, the exit code will be 143", e);
    }
  }

  /** Begins to stop the app. The exit code 1 makes Docker start it again. */
  void stop(int exitCode) {
    if (stopping.begin(exitCode)) {
      // Not a daemon: Java would end without waiting for it, and with exit code 0.
      Thread.ofPlatform().daemon(false).name("clean-stop").start(this::leave);
    }
  }

  private void leave() {
    AvailabilityChangeEvent.publish(context, ReadinessState.REFUSING_TRAFFIC);
    closeDoor();
    // Closing the context waits for the open requests. The exit then runs the hooks of the JVM, in
    // which the OpenTelemetry agent sends its last data.
    System.exit(SpringApplication.exit(context, stopping::exitCode)); // NOPMD DoNotTerminateVM
  }

  private void closeDoor() {
    if (context.getWebServer() instanceof TomcatWebServer server
        && server.getTomcat().getConnector().getProtocolHandler()
            instanceof AbstractProtocol<?> protocol) {
      protocol.closeServerSocketGraceful();
      stopping.doorIsClosed();
      answerLastRequests();
    }
  }

  /** Gives the open connections a moment. Each answer now closes its connection. */
  private static void answerLastRequests() {
    try {
      Thread.sleep(QUIET);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  /**
   * Runs an action at SIGTERM, on a thread of its own.
   *
   * <p>Java has no public way to do it. {@code sun.misc.Signal} is supported for exactly this, but
   * the compiler warns about it, so it is called by its name.
   */
  private static void onTerminate(Runnable action) throws ReflectiveOperationException {
    Class<?> signal = Class.forName("sun.misc.Signal");
    Class<?> handler = Class.forName("sun.misc.SignalHandler");
    Object onSignal =
        Proxy.newProxyInstance(
            CleanStop.class.getClassLoader(),
            new Class<?>[] {handler},
            (proxy, method, arguments) -> {
              if ("handle".equals(method.getName())) {
                action.run();
              }
              return null;
            });
    signal
        .getMethod("handle", signal, handler)
        .invoke(null, signal.getConstructor(String.class).newInstance("TERM"), onSignal);
  }
}
