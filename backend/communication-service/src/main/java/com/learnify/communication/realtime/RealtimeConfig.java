package com.learnify.communication.realtime;

import lombok.RequiredArgsConstructor;
import org.springframework.amqp.core.AnonymousQueue;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class RealtimeConfig implements WebSocketConfigurer {

    static final String EXCHANGE = "learnify.realtime";

    private final RealtimeHub hub;

    /** Any origin may connect: a socket is useless until it presents an access token, and no cookies are involved. */
    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(hub, "/api/realtime").setAllowedOriginPatterns("*");
    }

    @Configuration
    static class Fanout {

        @Bean
        FanoutExchange realtimeExchange() {
            return new FanoutExchange(EXCHANGE, true, false);
        }

        /** Every running instance gets its own queue, because a user may be connected to any of them. */
        @Bean
        Queue realtimeQueue() {
            return new AnonymousQueue();
        }

        @Bean
        Binding realtimeBinding(Queue realtimeQueue, FanoutExchange realtimeExchange) {
            return BindingBuilder.bind(realtimeQueue).to(realtimeExchange);
        }
    }
}
