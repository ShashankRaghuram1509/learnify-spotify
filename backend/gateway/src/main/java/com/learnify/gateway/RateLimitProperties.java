package com.learnify.gateway;

import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Requests per minute and client address. A whole college can share one address, so the limits stop floods and password
 * guessing by the thousand; user-service protects each single account much more strictly.
 *
 * @param trustedProxies how many proxies in front of the gateway append to X-Forwarded-For (CloudFront and the load
 *                       balancer: 2). With 0 the header is ignored, because anyone can send it.
 */
@ConfigurationProperties(prefix = "learnify.rate-limit")
public record RateLimitProperties(boolean enabled, int trustedProxies, int perMinute, List<Rule> rules) {

    public RateLimitProperties {
        rules = rules == null ? new ArrayList<>() : rules;
    }

    /** A stricter limit for the listed paths (exact, or a prefix ending in /**). */
    public record Rule(String name, int perMinute, List<String> paths) {
    }
}
