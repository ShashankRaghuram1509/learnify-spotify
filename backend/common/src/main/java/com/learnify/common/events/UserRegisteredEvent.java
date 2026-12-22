package com.learnify.common.events;

import java.time.Instant;
import java.util.UUID;

/**
 * A new account was created (self sign-up or an admin-created instructor).
 */
public record UserRegisteredEvent(UUID eventId, UUID userId, String email, String fullName, String role, Instant registeredAt) {
}
