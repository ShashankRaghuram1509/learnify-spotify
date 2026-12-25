package com.learnify.communication.notify;

import com.learnify.common.events.Events;
import java.util.Map;
import org.springframework.amqp.core.Declarables;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class Queues {

    static final String USER_REGISTERED = "communication-service.user-registered";
    static final String PASSWORD_RESET = "communication-service.password-reset";
    static final String PAYMENT_COMPLETED = "communication-service.payment-completed";
    static final String PAYMENT_REFUNDED = "communication-service.payment-refunded";
    static final String SUBMISSION_GRADED = "communication-service.submission-graded";
    static final String COURSE_COMPLETED = "communication-service.course-completed";
    static final String NOTIFICATION_REQUESTED = "communication-service.notification-requested";

    @Bean
    Declarables communicationSubscriptions() {
        Map<String, String> subscriptions = Map.of(
                USER_REGISTERED, Events.USER_REGISTERED,
                PASSWORD_RESET, Events.PASSWORD_RESET_REQUESTED,
                PAYMENT_COMPLETED, Events.PAYMENT_COMPLETED,
                PAYMENT_REFUNDED, Events.PAYMENT_REFUNDED,
                SUBMISSION_GRADED, Events.SUBMISSION_GRADED,
                COURSE_COMPLETED, Events.COURSE_COMPLETED,
                NOTIFICATION_REQUESTED, Events.NOTIFICATION_REQUESTED);
        return new Declarables(subscriptions.entrySet().stream()
                .flatMap(e -> Events.subscription(e.getKey(), e.getValue()).getDeclarables().stream())
                .toList());
    }
}
