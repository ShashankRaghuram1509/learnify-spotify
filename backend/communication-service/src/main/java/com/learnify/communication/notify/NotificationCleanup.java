package com.learnify.communication.notify;

import com.learnify.communication.domain.NotificationRepository;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
public class NotificationCleanup {

    private final NotificationRepository notifications;

    /** Notifications are pointers to things stored elsewhere, so old ones can go. */
    @Transactional
    @Scheduled(cron = "${learnify.communication.cleanup-cron:0 45 3 * * *}")
    public void deleteOld() {
        notifications.deleteOlderThan(Instant.now().minus(Duration.ofDays(180)));
    }
}
