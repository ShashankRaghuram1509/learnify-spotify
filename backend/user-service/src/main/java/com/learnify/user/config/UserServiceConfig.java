package com.learnify.user.config;

import com.learnify.common.events.Events;
import com.learnify.user.messaging.PaymentCompletedListener;
import org.springframework.amqp.core.Declarables;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class UserServiceConfig {

    /** BCrypt by default, with an algorithm prefix so hashes can be upgraded later. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    Declarables paymentRefundedSubscription() {
        return Events.subscription(PaymentCompletedListener.REFUND_QUEUE, Events.PAYMENT_REFUNDED);
    }

    @Bean
    Declarables paymentCompletedSubscription() {
        return Events.subscription(PaymentCompletedListener.QUEUE, Events.PAYMENT_COMPLETED);
    }
}
