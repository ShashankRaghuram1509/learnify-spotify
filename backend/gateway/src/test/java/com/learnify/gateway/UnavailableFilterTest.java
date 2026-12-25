package com.learnify.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.ConnectException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

class UnavailableFilterTest {

    private final UnavailableFilter filter = new UnavailableFilter();
    private final MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/api/courses"));

    @Test
    void aServiceThatCannotBeReachedIsA503() {
        filter.filter(exchange, e -> Mono.error(new IllegalStateException(new ConnectException("Connection refused")))).block();
        assertThat(exchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(exchange.getResponse().getHeaders().getFirst("Retry-After")).isEqualTo("10");
        assertThat(exchange.getResponse().getBodyAsString().block()).contains("Try again in a minute");
    }

    @Test
    void otherErrorsAreLeftAlone() {
        assertThatThrownBy(() -> filter.filter(exchange, e -> Mono.error(new IllegalArgumentException("bug"))).block())
                .isInstanceOf(IllegalArgumentException.class);
    }
}
