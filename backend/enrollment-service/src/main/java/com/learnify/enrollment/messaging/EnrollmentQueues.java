package com.learnify.enrollment.messaging;

import com.learnify.common.events.Events;
import org.springframework.amqp.core.Declarables;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class EnrollmentQueues {

    @Bean
    Declarables enrollmentPaymentSubscription() {
        return Events.subscription(EnrollmentListeners.PAYMENT_QUEUE, Events.PAYMENT_COMPLETED);
    }

    @Bean
    Declarables enrollmentRefundSubscription() {
        return Events.subscription(EnrollmentListeners.REFUND_QUEUE, Events.PAYMENT_REFUNDED);
    }

    @Bean
    Declarables enrollmentGradedSubscription() {
        return Events.subscription(EnrollmentListeners.GRADED_QUEUE, Events.SUBMISSION_GRADED);
    }
}
