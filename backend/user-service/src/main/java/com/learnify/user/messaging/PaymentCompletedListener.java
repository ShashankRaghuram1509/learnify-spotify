package com.learnify.user.messaging;

import com.learnify.common.events.PaymentCompletedEvent;
import com.learnify.common.messaging.ProcessedEvents;
import com.learnify.user.user.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Activates a subscription when a plan payment completes. Course purchases are handled by enrollment-service.
 */
@Component
@RequiredArgsConstructor
public class PaymentCompletedListener {

    public static final String QUEUE = "user-service.payment-completed";

    private final ProcessedEvents processedEvents;
    private final UserService userService;

    @RabbitListener(queues = QUEUE)
    @Transactional
    public void onPaymentCompleted(PaymentCompletedEvent event) {
        if (event.planName() == null || event.courseId() != null) {
            return;
        }
        if (!processedEvents.markProcessed("payment-completed:" + event.eventId())) {
            return;
        }
        userService.activateSubscription(event.userId(), event.planName(), event.completedAt());
    }
}
