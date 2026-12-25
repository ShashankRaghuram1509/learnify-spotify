package com.learnify.common.events;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * A completed payment was refunded in full. Exactly one of {@code courseId} or {@code planName} is set.
 */
public record PaymentRefundedEvent(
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
        Instant refundedAt) {
}
