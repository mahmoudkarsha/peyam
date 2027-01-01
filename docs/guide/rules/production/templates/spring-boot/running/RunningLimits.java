package com.org.app.shared.running;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The numbers that say when the app is overloaded, how long a stop may take, and what is heavy.
 *
 * <p>The Compose files change them with environment variables, through {@code application.yml}.
 *
 * @param memoryPercent refuses above this much used memory, and accepts again 10 below it
 * @param delayMs refuses when work starts later than this, and accepts again below a fifth of it
 * @param openRequests refuses above this many, and accepts again below three quarters of it
 * @param stopTimeout how long open requests and jobs may take when the app stops
 * @param slowJob a job that runs longer is logged
 * @param resultRows a query that gives more rows is logged
 * @param calm how long everything must be below its lower limit before the app accepts again
 * @param leak how long the memory may stay full before the app restarts
 * @param leakOpenRequests it only restarts with fewer open requests than this
 * @param slowRequest a slower request is logged, when no traces are sent
 */
@ConfigurationProperties("running")
public record RunningLimits(
    @DefaultValue("85") int memoryPercent,
    @DefaultValue("500") int delayMs,
    @DefaultValue("200") int openRequests,
    @DefaultValue("20s") Duration stopTimeout,
    @DefaultValue("60s") Duration slowJob,
    @DefaultValue("5000") int resultRows,
    @DefaultValue("5s") Duration calm,
    @DefaultValue("5m") Duration leak,
    @DefaultValue("5") int leakOpenRequests,
    @DefaultValue("1s") Duration slowRequest) {}
