package com.learnify.common.messaging;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Makes event handlers idempotent: RabbitMQ delivers at least once, so a handler records each event id
 * in the same transaction as its own changes and skips ids it has seen before.
 */
@Component
@RequiredArgsConstructor
public class ProcessedEvents {

    private final JdbcTemplate jdbcTemplate;

    /** Returns {@code true} the first time an id is seen, {@code false} for duplicates. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean markProcessed(String eventId) {
        return jdbcTemplate.update("INSERT INTO processed_events (event_id) VALUES (?) ON CONFLICT DO NOTHING", eventId) == 1;
    }
}
