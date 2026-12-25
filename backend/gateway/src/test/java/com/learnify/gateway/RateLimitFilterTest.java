package com.learnify.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;

class RateLimitFilterTest {

    private final AtomicLong now = new AtomicLong();

    private RateLimitFilter filter(int proxies) {
        return new RateLimitFilter(new RateLimitProperties(true, proxies, 100,
                List.of(new RateLimitProperties.Rule("sign-in", 3, List.of("/api/auth/login", "/api/contact/**")))), now::get);
    }

    private static ServerHttpRequest request(String path, String forwardedFor) {
        return MockServerHttpRequest.post(path).header("X-Forwarded-For", forwardedFor).build();
    }

    @Test
    void refillsOverTime() {
        RateLimitFilter filter = filter(1);
        for (int i = 0; i < 3; i++) {
            assertThat(filter.allow(request("/api/auth/login", "1.1.1.1"))).isTrue();
        }
        assertThat(filter.allow(request("/api/auth/login", "1.1.1.1"))).isFalse();
        now.addAndGet(TimeUnit.SECONDS.toNanos(21));
        assertThat(filter.allow(request("/api/auth/login", "1.1.1.1"))).isTrue();
        assertThat(filter.allow(request("/api/auth/login", "1.1.1.1"))).isFalse();
    }

    @Test
    void strictRulesDoNotSlowOtherPathsOrOtherClients() {
        RateLimitFilter filter = filter(1);
        for (int i = 0; i < 4; i++) {
            filter.allow(request("/api/auth/login", "1.1.1.1"));
        }
        assertThat(filter.allow(request("/api/courses", "1.1.1.1"))).isTrue();
        assertThat(filter.allow(request("/api/auth/login", "2.2.2.2"))).isTrue();
    }

    @Test
    void takesTheAddressThatOurProxiesSaw() {
        assertThat(filter(2).client(request("/", "9.9.9.9, 1.1.1.1, 10.0.0.5"))).isEqualTo("1.1.1.1");
        // A client cannot pretend to be someone else when no proxy is trusted.
        assertThat(filter(0).client(request("/", "9.9.9.9"))).isEqualTo("unknown");
        // Fewer entries than proxies: the request did not come through them.
        assertThat(filter(2).client(request("/", "9.9.9.9"))).isEqualTo("unknown");
    }

    @Test
    void countsAnIpv6NetworkAsOneClient() {
        RateLimitFilter filter = filter(1);
        assertThat(filter.client(request("/", "2001:db8:1:2:aaaa::1"))).isEqualTo(filter.client(request("/", "2001:db8:1:2:bbbb::9")));
        assertThat(filter.client(request("/", "2001:db8:1:2::1"))).isNotEqualTo(filter.client(request("/", "2001:db8:1:3::1")));
    }

    @Test
    void matchesExactPathsAndPrefixes() {
        assertThat(RateLimitFilter.matches(List.of("/api/contact/**"), "/api/contact/x")).isTrue();
        assertThat(RateLimitFilter.matches(List.of("/api/auth/login"), "/api/auth/logout")).isFalse();
    }
}
