package com.learnify.common.messaging;

import com.learnify.common.events.Events;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Publishes pending outbox rows with publisher confirms. Rows are locked with SKIP LOCKED, so several
 * instances of a service can run the publisher without sending an event twice.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "learnify.outbox", name = "enabled", havingValue = "true", matchIfMissing = true)
public class OutboxPublisher {

    private static final String SELECT_PENDING = """
            SELECT id, routing_key, event_type, payload FROM outbox_events
            WHERE published_at IS NULL ORDER BY created_at LIMIT 50 FOR UPDATE SKIP LOCKED""";

    private final JdbcTemplate jdbcTemplate;
    private final RabbitTemplate rabbitTemplate;
    private final JsonMapper jsonMapper;
    private final TransactionTemplate transactionTemplate;

    private volatile Instant lastFailureLogged = Instant.EPOCH;

    @Scheduled(fixedDelayString = "${learnify.outbox.poll-interval:1000}", initialDelayString = "${learnify.outbox.initial-delay:5000}")
    public void publishPending() {
        try {
            transactionTemplate.executeWithoutResult(status -> {
                List<OutboxRow> rows = jdbcTemplate.query(SELECT_PENDING, (rs, rowNum) -> new OutboxRow(
                        rs.getObject("id", UUID.class), rs.getString("routing_key"),
                        rs.getString("event_type"), rs.getString("payload")));
                for (OutboxRow row : rows) {
                    Object event = deserialize(row);
                    rabbitTemplate.invoke(operations -> {
                        operations.convertAndSend(Events.EXCHANGE, row.routingKey(), event);
                        operations.waitForConfirmsOrDie(5_000);
                        return null;
                    });
                    jdbcTemplate.update("UPDATE outbox_events SET published_at = now() WHERE id = ?", row.id());
                }
            });
        } catch (RuntimeException e) {
            if (Duration.between(lastFailureLogged, Instant.now()).toSeconds() >= 60) {
                log.warn("Could not publish outbox events, will retry: {}", e.getMessage());
                lastFailureLogged = Instant.now();
            }
        }
    }

    private Object deserialize(OutboxRow row) {
        try {
            return jsonMapper.readValue(row.payload(), Class.forName(row.eventType()));
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("Unknown outbox event type " + row.eventType(), e);
        }
    }

    private record OutboxRow(UUID id, String routingKey, String eventType, String payload) {
    }
}
