package com.org.app.shared.running;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** Reads the limits from {@code application.yml}. Spring finds everything else by itself. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(RunningLimits.class)
class RunningConfiguration {}
