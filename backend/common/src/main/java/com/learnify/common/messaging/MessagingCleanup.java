package com.learnify.common.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Keeps the messaging tables small. Published events are removed after a week, and consumed-event ids after 60 days,
 * which is far longer than RabbitMQ would ever take to redeliver a message.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MessagingCleanup {

    private final JdbcTemplate jdbcTemplate;

    @Scheduled(cron = "${learnify.outbox.cleanup-cron:0 15 3 * * *}")
    public void deleteOldRows() {
        int events = jdbcTemplate.update("DELETE FROM outbox_events WHERE published_at < now() - interval '7 days'");
        int processed = jdbcTemplate.update("DELETE FROM processed_events WHERE processed_at < now() - interval '60 days'");
        if (events + processed > 0) {
            log.info("Deleted {} published events and {} consumed-event ids", events, processed);
        }
    }
}
