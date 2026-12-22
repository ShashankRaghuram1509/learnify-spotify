package com.learnify.common.events;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * A payment was verified. Exactly one of {@code courseId} (course purchase) or {@code planName} (subscription) is set.
 */
public record PaymentCompletedEvent(
        UUID eventId,
        UUID paymentId,
        UUID userId,
        String userName,
        String userEmail,
        UUID courseId,
        String courseTitle,
        String planName,
        BigDecimal amount,
        String currency,
        Instant completedAt) {
}
