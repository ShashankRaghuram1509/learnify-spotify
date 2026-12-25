package com.learnify.communication.realtime;

import java.util.Set;
import java.util.UUID;

/**
 * Tells connected apps that something changed, so they fetch it again. It carries no content: the REST API stays the
 * only place that decides who may read what.
 *
 * @param type  message, notification or session
 * @param refId the conversation or session it is about, or null
 */
public record RealtimeSignal(Set<UUID> userIds, String type, UUID refId) {
}
