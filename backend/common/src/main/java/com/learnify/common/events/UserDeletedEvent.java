package com.learnify.common.events;

import java.time.Instant;
import java.util.UUID;

/** A user closed their account. Every service removes the personal data it holds about them. */
public record UserDeletedEvent(UUID eventId, UUID userId, Instant deletedAt) {
}
