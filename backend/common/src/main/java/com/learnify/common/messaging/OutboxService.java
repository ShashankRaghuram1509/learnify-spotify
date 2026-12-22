package com.learnify.common.messaging;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Transactional outbox: events are written to the service's own database in the same transaction as the
 * change that caused them, then {@link OutboxPublisher} delivers them to RabbitMQ. An event is never lost
 * because the broker was down, and never published for a change that rolled back.
 */
@Component
@RequiredArgsConstructor
public class OutboxService {

    private final JdbcTemplate jdbcTemplate;
    private final JsonMapper jsonMapper;

    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(String routingKey, Object event) {
        jdbcTemplate.update(
                "INSERT INTO outbox_events (id, routing_key, event_type, payload) VALUES (?, ?, ?, ?)",
                UUID.randomUUID(), routingKey, event.getClass().getName(), jsonMapper.writeValueAsString(event));
    }
}
