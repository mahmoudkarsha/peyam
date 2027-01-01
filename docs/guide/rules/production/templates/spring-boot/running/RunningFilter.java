package com.org.app.shared.running;

import jakarta.servlet.AsyncEvent;
import jakarta.servlet.AsyncListener;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsUtils;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

/** Comes before everything else: refuses under load, and keeps the list of open requests. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RunningFilter extends OncePerRequestFilter {

  private static final Logger log = LoggerFactory.getLogger(RunningFilter.class);

  /** With telemetry, slow requests are kept as traces (PROD-HEAVY-01). */
  private static final boolean SENDS_TRACES =
      !System.getenv().getOrDefault("OTEL_EXPORTER_OTLP_ENDPOINT", "").isBlank()
          && !"true".equalsIgnoreCase(System.getenv("OTEL_SDK_DISABLED"));

  private final RunningLimits limits;
  private final RunningTasks tasks;
  private final Overload overload;
  private final Stopping stopping;
  private final Refusal refusal;

  RunningFilter(
      RunningLimits limits,
      RunningTasks tasks,
      Overload overload,
      Stopping stopping,
      Refusal refusal) {
    super();
    this.limits = limits;
    this.tasks = tasks;
    this.overload = overload;
    this.stopping = stopping;
    this.refusal = refusal;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (stopping.isDoorClosed()) {
      response.setHeader("Connection", "close");
    }
    String path = request.getRequestURI();
    if (path.startsWith("/health/")) {
      chain.doFilter(request, response);
    } else if (mayBeRefused(request, path) && overload.refusesRequest()) {
      refusal.write(request, response);
    } else {
      answer(request, response, chain);
    }
  }

  private static boolean mayBeRefused(HttpServletRequest request, String path) {
    return !path.startsWith("/v1/operations/") && !CorsUtils.isPreFlightRequest(request);
  }

  private void answer(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    RunningTask task = RunningTask.request(() -> route(request));
    tasks.begin(task);
    try {
      chain.doFilter(request, response);
    } finally {
      tasks.leaveThread();
      if (request.isAsyncStarted()) {
        request.getAsyncContext().addListener(new EndOfAnswer(task, request, response));
      } else {
        end(task, request, response);
      }
    }
  }

  private void end(RunningTask task, HttpServletRequest request, HttpServletResponse response) {
    tasks.end(task);
    if (!SENDS_TRACES && task.age().compareTo(limits.slowRequest()) > 0) {
      log.atWarn()
          .addKeyValue("event.name", "request.slow")
          .addKeyValue("route", route(request))
          .addKeyValue("status", response.getStatus())
          .addKeyValue("durationMs", task.age().toMillis())
          .log("request was slow");
    }
  }

  /** Returns {@code GET /v1/orders/{id}}, never the real address: that has IDs in it. */
  private static String route(HttpServletRequest request) {
    Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
    return request.getMethod() + " " + (pattern == null ? "(no route)" : pattern);
  }

  /** Waits for the end of an answer that is written after the filter has returned. */
  private final class EndOfAnswer implements AsyncListener {
    private final RunningTask task;
    private final HttpServletRequest request;
    private final HttpServletResponse response;

    private EndOfAnswer(
        RunningTask task, HttpServletRequest request, HttpServletResponse response) {
      this.task = task;
      this.request = request;
      this.response = response;
    }

    @Override
    public void onComplete(AsyncEvent event) {
      end(task, request, response);
    }

    @Override
    public void onStartAsync(AsyncEvent event) {
      event.getAsyncContext().addListener(this);
    }

    @Override
    public void onTimeout(AsyncEvent event) {
      // onComplete comes too
    }

    @Override
    public void onError(AsyncEvent event) {
      // onComplete comes too
    }
  }
}
