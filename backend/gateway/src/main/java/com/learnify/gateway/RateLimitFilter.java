package com.learnify.gateway;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.function.LongSupplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * A token bucket per client address and rule, kept in memory: with several gateway instances each one counts for itself.
 * It runs as a gateway filter, after CORS headers are set, so browsers can read the 429 answer.
 */
@Component
public class RateLimitFilter implements GlobalFilter, Ordered {

    private static final byte[] BODY = """
            {"title":"Too Many Requests","status":429,"detail":"Too many requests. Wait a moment and try again"}"""
            .getBytes(StandardCharsets.UTF_8);

    private final RateLimitProperties properties;
    private final LongSupplier nanoTime;
    private final Cache<String, Bucket> buckets = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofMinutes(5)).maximumSize(200_000).build();

    @Autowired
    public RateLimitFilter(RateLimitProperties properties) {
        this(properties, System::nanoTime);
    }

    RateLimitFilter(RateLimitProperties properties, LongSupplier nanoTime) {
        this.properties = properties;
        this.nanoTime = nanoTime;
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        if (!properties.enabled() || HttpMethod.OPTIONS.equals(request.getMethod()) || allow(request)) {
            return chain.filter(exchange);
        }
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
        response.getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        response.getHeaders().set("Retry-After", "10");
        return response.writeWith(Mono.just(response.bufferFactory().wrap(BODY)));
    }

    boolean allow(ServerHttpRequest request) {
        String client = client(request);
        String path = request.getPath().value();
        for (RateLimitProperties.Rule rule : properties.rules()) {
            if (matches(rule.paths(), path) && !take(rule.name() + "|" + client, rule.perMinute())) {
                return false;
            }
        }
        return take("all|" + client, properties.perMinute());
    }

    private boolean take(String key, int perMinute) {
        return buckets.get(key, k -> new Bucket(perMinute, nanoTime.getAsLong())).take(perMinute, nanoTime.getAsLong());
    }

    static boolean matches(List<String> paths, String path) {
        return paths.stream().anyMatch(p -> p.endsWith("/**") ? path.startsWith(p.substring(0, p.length() - 2)) : path.equals(p));
    }

    /** The address our own proxies saw. Entries further left in X-Forwarded-For were written by the client. */
    String client(ServerHttpRequest request) {
        int proxies = properties.trustedProxies();
        if (proxies > 0) {
            String[] hops = String.join(",", request.getHeaders().getValuesAsList("X-Forwarded-For")).split(",");
            if (hops.length >= proxies && !hops[hops.length - proxies].isBlank()) {
                return network(hops[hops.length - proxies].trim());
            }
        }
        InetSocketAddress remote = request.getRemoteAddress();
        return remote == null || remote.getAddress() == null ? "unknown" : network(remote.getAddress().getHostAddress());
    }

    /** One home or phone gets a whole IPv6 /64, so the lower half of the address does not count. */
    private static String network(String address) {
        if (!address.contains(":") || !address.matches("[0-9a-fA-F:.%\\w]+")) {
            return address;
        }
        try {
            InetAddress parsed = InetAddress.getByName(address.contains("%") ? address.substring(0, address.indexOf('%')) : address);
            return parsed instanceof Inet6Address ? HexFormat.of().formatHex(Arrays.copyOf(parsed.getAddress(), 8)) : address;
        } catch (java.net.UnknownHostException e) {
            return address;
        }
    }

    private static final class Bucket {
        private double tokens;
        private long updated;

        Bucket(int perMinute, long now) {
            this.tokens = perMinute;
            this.updated = now;
        }

        synchronized boolean take(int perMinute, long now) {
            tokens = Math.min(perMinute, tokens + (now - updated) / 60e9 * perMinute);
            updated = now;
            if (tokens < 1) {
                return false;
            }
            tokens -= 1;
            return true;
        }
    }
}
