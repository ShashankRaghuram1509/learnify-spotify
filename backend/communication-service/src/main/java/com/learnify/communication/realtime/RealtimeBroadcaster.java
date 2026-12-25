package com.learnify.communication.realtime;

import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Sends signals to every instance once the change that caused them is committed. */
@Slf4j
@Component
@RequiredArgsConstructor
public class RealtimeBroadcaster {

    private final ApplicationEventPublisher publisher;
    private final RabbitTemplate rabbitTemplate;

    public void signal(Set<UUID> userIds, String type, UUID refId) {
        publisher.publishEvent(new RealtimeSignal(userIds, type, refId));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void afterCommit(RealtimeSignal signal) {
        try {
            rabbitTemplate.convertAndSend(RealtimeConfig.EXCHANGE, "", signal);
        } catch (AmqpException e) {
            // The app also refreshes on its own, so a lost signal only means a slower update.
            log.debug("Could not send a realtime signal: {}", e.getMessage());
        }
    }
}
