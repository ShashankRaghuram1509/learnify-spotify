package com.learnify.user.messaging;

import com.learnify.common.events.PaymentCompletedEvent;
import com.learnify.common.events.PaymentRefundedEvent;
import com.learnify.common.messaging.ProcessedEvents;
import com.learnify.user.user.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Activates a subscription when a plan payment completes and ends it when it is refunded. Course purchases are handled by enrollment-service.
 */
@Component
@RequiredArgsConstructor
public class PaymentCompletedListener {

    public static final String QUEUE = "user-service.payment-completed";

    public static final String REFUND_QUEUE = "user-service.payment-refunded";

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

    @RabbitListener(queues = REFUND_QUEUE)
    @Transactional
    public void onPaymentRefunded(PaymentRefundedEvent event) {
        if (event.planName() != null && event.courseId() == null
                && processedEvents.markProcessed("payment-refunded:" + event.eventId())) {
            userService.refundSubscription(event.userId(), event.planName());
        }
    }
}
