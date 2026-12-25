package com.learnify.common.events;

import java.time.Instant;
import java.util.UUID;

/**
 * Someone asked to reset the password of an existing account. The code is short-lived and works once.
 */
public record PasswordResetRequestedEvent(UUID eventId, UUID userId, String email, String fullName, String code,
                                          Instant expiresAt) {
}
