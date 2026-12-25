package com.learnify.common.events;

import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;

/**
 * Names of the event exchange and routing keys shared by all services.
 */
public final class Events {

    /** Topic exchange that carries every domain event. */
    public static final String EXCHANGE = "learnify.events";

    /** Messages that fail after retries are routed here, into "&lt;queue&gt;.dlq". */
    public static final String DEAD_LETTER_EXCHANGE = "learnify.events.dlx";

    public static final String USER_REGISTERED = "user.registered";
    public static final String USER_DELETED = "user.deleted";
    public static final String PAYMENT_COMPLETED = "payment.completed";
    public static final String SUBMISSION_GRADED = "submission.graded";
    public static final String COURSE_COMPLETED = "course.completed";
    public static final String PAYMENT_REFUNDED = "payment.refunded";
    public static final String PASSWORD_RESET_REQUESTED = "password.reset.requested";
    public static final String NOTIFICATION_REQUESTED = "notification.requested";

    private Events() {
    }

    /**
     * Declares a durable queue bound to {@link #EXCHANGE} for the routing key, plus its dead-letter queue.
     */
    public static Declarables subscription(String queueName, String routingKey) {
        Queue queue = QueueBuilder.durable(queueName)
                .deadLetterExchange(DEAD_LETTER_EXCHANGE)
                .deadLetterRoutingKey(queueName)
                .build();
        Queue deadLetterQueue = QueueBuilder.durable(queueName + ".dlq").build();
        return new Declarables(
                queue,
                deadLetterQueue,
                BindingBuilder.bind(queue).to(new TopicExchange(EXCHANGE)).with(routingKey),
                BindingBuilder.bind(deadLetterQueue).to(new DirectExchange(DEAD_LETTER_EXCHANGE)).with(queueName));
    }
}
