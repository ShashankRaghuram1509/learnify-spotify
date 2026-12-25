package com.learnify.common.messaging;

import com.learnify.common.events.UserDeletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Listens for closed accounts on behalf of the service's {@link UserDataEraser}, if it has one. */
@Slf4j
@Component
@RequiredArgsConstructor
public class UserDeletionListener {

    private final ProcessedEvents processedEvents;
    private final ObjectProvider<UserDataEraser> eraser;

    @RabbitListener(queues = "${spring.application.name}.user-deleted")
    @Transactional
    public void onUserDeleted(UserDeletedEvent event) {
        UserDataEraser target = eraser.getIfAvailable();
        if (target != null && processedEvents.markProcessed("user-deleted:" + event.eventId())) {
            target.erase(event.userId());
            log.info("Removed personal data of closed account {}", event.userId());
        }
    }
}
