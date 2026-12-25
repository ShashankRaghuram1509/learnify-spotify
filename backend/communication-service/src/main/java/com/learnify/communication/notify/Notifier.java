package com.learnify.communication.notify;

import com.learnify.communication.delivery.DeliveryQueue;
import com.learnify.communication.delivery.PushSender;
import com.learnify.communication.domain.Notification;
import com.learnify.communication.domain.NotificationRepository;
import com.learnify.communication.domain.Recipients;
import com.learnify.communication.domain.Recipients.Recipient;
import com.learnify.communication.realtime.RealtimeBroadcaster;
import java.time.Duration;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates an in-app notification and, depending on the user's settings, an email and push messages. */
@Service
@RequiredArgsConstructor
@Transactional
public class Notifier {

    private final NotificationRepository notifications;
    private final Recipients recipients;
    private final DeliveryQueue deliveries;
    private final PushSender pushSender;
    private final RealtimeBroadcaster realtime;

    public void notify(UUID userId, String type, String title, String body, String link, boolean sendEmail) {
        String shortTitle = clip(title, 200);
        notifications.save(new Notification(userId, type, shortTitle, body, link));
        Recipient recipient = recipients.find(userId).orElse(null);
        if (sendEmail && recipient != null && recipient.emailEnabled() && recipient.email() != null) {
            deliveries.enqueue("email", recipient.email(), recipient.fullName(), shortTitle, body, link, null);
        }
        push(userId, recipient, shortTitle, body, link);
        realtime.signal(Set.of(userId), "notification", null);
    }

    /** A push message without an entry in the notification list (chat messages have their own unread count). */
    public void pushOnly(UUID userId, String title, String body, String link) {
        push(userId, recipients.find(userId).orElse(null), clip(title, 200), body, link);
    }

    /** An email the user asked for or must get, sent whatever their notification settings are. */
    public void requiredEmail(String email, String name, String subject, String text, String link, Instant expiresAt) {
        deliveries.enqueue("email", email, name, clip(subject, 200), text, link, expiresAt);
    }

    private void push(UUID userId, Recipient recipient, String title, String body, String link) {
        if (!pushSender.isEnabled() || (recipient != null && !recipient.pushEnabled())) {
            return;
        }
        Instant expiresAt = Instant.now().plus(Duration.ofHours(12));
        recipients.deviceTokens(userId)
                .forEach(token -> deliveries.enqueue("push", token, null, title, clip(body, 500), link, expiresAt));
    }

    private static String clip(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 1) + "…";
    }
}
