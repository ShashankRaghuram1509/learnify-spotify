package com.learnify.enrollment.messaging;

import com.learnify.common.events.PaymentCompletedEvent;
import com.learnify.common.events.PaymentRefundedEvent;
import com.learnify.common.events.SubmissionGradedEvent;
import com.learnify.common.messaging.ProcessedEvents;
import com.learnify.enrollment.service.CompletionService;
import com.learnify.enrollment.service.EnrollmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Consumes payment and grading events. Each event is processed once (see {@link ProcessedEvents}). */
@Component
@RequiredArgsConstructor
public class EnrollmentListeners {

    public static final String PAYMENT_QUEUE = "enrollment-service.payment-completed";
    public static final String GRADED_QUEUE = "enrollment-service.submission-graded";

    public static final String REFUND_QUEUE = "enrollment-service.payment-refunded";

    private final ProcessedEvents processedEvents;
    private final EnrollmentService enrollmentService;

    /** A completed course purchase enrolls the buyer. Plan purchases are handled by user-service. */
    @RabbitListener(queues = PAYMENT_QUEUE)
    @Transactional
    public void onPaymentCompleted(PaymentCompletedEvent event) {
        if (event.courseId() == null || !processedEvents.markProcessed("payment-completed:" + event.eventId())) {
            return;
        }
        enrollmentService.enrollFromPurchase(event);
    }

    /** A refunded course purchase no longer gives access. Refunded plans are handled by user-service. */
    @RabbitListener(queues = REFUND_QUEUE)
    @Transactional
    public void onPaymentRefunded(PaymentRefundedEvent event) {
        if (event.courseId() == null || !processedEvents.markProcessed("payment-refunded:" + event.eventId())) {
            return;
        }
        enrollmentService.refundPurchase(event);
    }

    /** A test graded above 75% adds the progress bonus. */
    @RabbitListener(queues = GRADED_QUEUE)
    @Transactional
    public void onSubmissionGraded(SubmissionGradedEvent event) {
        if (!"test".equals(event.assignmentType())
                || event.percentage() <= CompletionService.TEST_BONUS_THRESHOLD_PERCENT
                || !processedEvents.markProcessed("submission-graded:" + event.eventId())) {
            return;
        }
        enrollmentService.awardTestBonus(event);
    }
}
