package com.org.app.shared.running;

import io.opentelemetry.api.trace.Span;
import io.opentelemetry.api.trace.SpanContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.DefaultCorsProcessor;
import tools.jackson.databind.json.JsonMapper;

/** Writes the answer {@code OVERLOADED} (PROD-LOAD-03a). */
@Component
class Refusal {

  private static final String RETRY_AFTER_SECONDS = "10";

  private final JsonMapper json;
  private final ObjectProvider<CorsConfigurationSource> cors;

  Refusal(
      JsonMapper json,
      @Qualifier("corsConfigurationSource") ObjectProvider<CorsConfigurationSource> cors) {
    this.json = json;
    this.cors = cors;
  }

  void write(HttpServletRequest request, HttpServletResponse response) throws IOException {
    if (!allowOtherOrigin(request, response)) {
      return;
    }
    byte[] body = json.writeValueAsBytes(problem(request));
    response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
    response.setHeader(HttpHeaders.RETRY_AFTER, RETRY_AFTER_SECONDS);
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.setContentLength(body.length);
    response.getOutputStream().write(body);
  }

  /**
   * Adds the CORS headers of the app, or a browser on another origin couldn't read the answer.
   *
   * @return false if the origin isn't allowed, and the answer is already written
   */
  private boolean allowOtherOrigin(HttpServletRequest request, HttpServletResponse response)
      throws IOException {
    CorsConfigurationSource source = cors.getIfAvailable();
    if (source == null) {
      return true;
    }
    boolean isAllowed =
        new DefaultCorsProcessor()
            .processRequest(source.getCorsConfiguration(request), request, response);
    if (response.containsHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN)) {
      response.setHeader(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, HttpHeaders.RETRY_AFTER);
    }
    return isAllowed;
  }

  /** Builds the Problem Details (DES-ERR-05), with the trace's ID (OBS-TRC-03c). */
  private static Map<String, Object> problem(HttpServletRequest request) {
    Map<String, Object> problem = new LinkedHashMap<>();
    problem.put("type", "about:blank");
    problem.put("title", "Too much load at the moment");
    problem.put("status", HttpServletResponse.SC_SERVICE_UNAVAILABLE);
    problem.put("instance", request.getRequestURI());
    problem.put("code", "OVERLOADED");
    SpanContext span = Span.current().getSpanContext();
    if (span.isValid()) {
      problem.put("traceId", span.getTraceId());
    }
    return problem;
  }
}
