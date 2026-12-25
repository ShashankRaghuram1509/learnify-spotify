package com.learnify.communication.delivery;

import java.sql.Types;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Outgoing email and push messages. They are written in the same transaction as the notification and sent by
 * {@link DeliveryWorker}, so a mail server outage delays messages instead of losing them.
 */
@Component
@RequiredArgsConstructor
public class DeliveryQueue {

    static final int MAX_ATTEMPTS = 6;

    private final JdbcClient jdbc;

    /** @param expiresAt after this time the message is pointless and is dropped (password codes), or null */
    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(String channel, String target, String targetName, String subject, String text, String link,
                        Instant expiresAt) {
        jdbc.sql("""
                INSERT INTO deliveries (id, channel, target, target_name, subject, body_text, link, expires_at)
                VALUES (:id, :channel, :target, :targetName, :subject, :text, :link, :expiresAt)""")
                .param("id", UUID.randomUUID()).param("channel", channel).param("target", target)
                .param("targetName", targetName).param("subject", subject).param("text", text).param("link", link)
                .param("expiresAt", expiresAt == null ? null : expiresAt.atOffset(ZoneOffset.UTC), Types.TIMESTAMP_WITH_TIMEZONE)
                .update();
    }

    /**
     * Takes up to 20 due messages. Each is pushed back before it is sent, so two instances never send the same one and
     * a crash mid-send only delays it.
     */
    @Transactional
    public List<Delivery> claimDue() {
        jdbc.sql("""
                UPDATE deliveries SET status = 'failed', last_error = 'expired before it could be sent'
                WHERE status = 'pending' AND expires_at < now()""").update();
        return jdbc.sql("""
                UPDATE deliveries SET attempts = attempts + 1,
                       next_attempt_at = now() + interval '30 seconds' * power(4, LEAST(attempts, 5))
                WHERE id IN (SELECT id FROM deliveries WHERE status = 'pending' AND next_attempt_at <= now()
                             ORDER BY next_attempt_at LIMIT 20 FOR UPDATE SKIP LOCKED)
                RETURNING id, channel, target, target_name, subject, body_text, link, attempts""")
                .query((rs, row) -> new Delivery(rs.getObject("id", UUID.class), rs.getString("channel"),
                        rs.getString("target"), rs.getString("target_name"), rs.getString("subject"),
                        rs.getString("body_text"), rs.getString("link"), rs.getInt("attempts")))
                .list();
    }

    /** The text is cleared once sent: it may hold a password code or a private message. */
    @Transactional
    public void markSent(UUID id) {
        jdbc.sql("UPDATE deliveries SET status = 'sent', sent_at = now(), last_error = NULL, body_text = '' WHERE id = :id")
                .param("id", id).update();
    }

    @Transactional
    public void markFailed(Delivery delivery, String error, boolean permanent) {
        String message = error == null ? "unknown error" : error.substring(0, Math.min(error.length(), 500));
        jdbc.sql("UPDATE deliveries SET last_error = :error, status = :status WHERE id = :id")
                .param("id", delivery.id()).param("error", message)
                .param("status", permanent || delivery.attempts() >= MAX_ATTEMPTS ? "failed" : "pending").update();
    }

    @Transactional
    public int deleteOld() {
        return jdbc.sql("DELETE FROM deliveries WHERE status <> 'pending' AND created_at < now() - interval '30 days'").update();
    }

    public record Delivery(UUID id, String channel, String target, String targetName, String subject, String text,
                           String link, int attempts) {
    }
}
