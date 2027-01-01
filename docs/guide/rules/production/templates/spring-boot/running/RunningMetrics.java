package com.org.app.shared.running;

import io.opentelemetry.api.GlobalOpenTelemetry;
import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.metrics.DoubleHistogram;
import io.opentelemetry.api.metrics.LongCounter;
import io.opentelemetry.api.metrics.Meter;
import java.time.Duration;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.springframework.stereotype.Component;

/** The metrics about load and jobs. Without the OpenTelemetry agent, they go nowhere. */
@Component
class RunningMetrics {

  private static final AttributeKey<String> JOB_NAME = AttributeKey.stringKey("job.name");
  private static final AttributeKey<String> JOB_OUTCOME = AttributeKey.stringKey("job.outcome");
  private static final List<Double> JOB_SECONDS =
      List.of(0.1, 0.5, 1.0, 5.0, 10.0, 30.0, 60.0, 120.0, 300.0, 600.0);

  private final Meter meter = GlobalOpenTelemetry.getMeter("running");
  private final LongCounter refused =
      meter
          .counterBuilder("app.requests.refused")
          .setUnit("{request}")
          .setDescription("Requests that were refused because the app was overloaded")
          .build();
  private final DoubleHistogram duration = histogram("job.duration", "How long a job ran");
  private final DoubleHistogram wait = histogram("job.wait", "How long a job waited in the queue");

  void showOverload(BooleanSupplier isRefusing) {
    meter
        .gaugeBuilder("app.overload.active")
        .ofLongs()
        .setDescription("1 while the app refuses requests")
        .buildWithCallback(gauge -> gauge.record(isRefusing.getAsBoolean() ? 1 : 0));
  }

  void requestRefused() {
    refused.add(1);
  }

  void jobWaited(String job, Duration waited) {
    wait.record(seconds(waited), Attributes.of(JOB_NAME, job));
  }

  void jobEnded(String job, String outcome, Duration took) {
    duration.record(seconds(took), Attributes.of(JOB_NAME, job, JOB_OUTCOME, outcome));
  }

  private DoubleHistogram histogram(String name, String description) {
    return meter
        .histogramBuilder(name)
        .setUnit("s")
        .setDescription(description)
        .setExplicitBucketBoundariesAdvice(JOB_SECONDS)
        .build();
  }

  private static double seconds(Duration duration) {
    return Math.max(duration.toMillis(), 0) / 1000.0;
  }
}
