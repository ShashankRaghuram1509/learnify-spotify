package com.learnify.common.events;

import java.util.UUID;

/**
 * Asks communication-service to notify one user. {@code link} is an in-app route such as {@code /placements};
 * {@code email} is optional and overrides the address communication-service knows for the user.
 */
public record NotificationRequestedEvent(
        UUID eventId,
        UUID userId,
        String email,
        String type,
        String title,
        String body,
        String link,
        boolean sendEmail) {

    public static NotificationRequestedEvent of(UUID userId, String type, String title, String body, String link,
                                                boolean sendEmail) {
        return new NotificationRequestedEvent(UUID.randomUUID(), userId, null, type, title, body, link, sendEmail);
    }
}
