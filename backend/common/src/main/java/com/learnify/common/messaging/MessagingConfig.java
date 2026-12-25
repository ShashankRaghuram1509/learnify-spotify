package com.learnify.common.messaging;

import com.learnify.common.events.Events;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.ExchangeBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import tools.jackson.databind.json.JsonMapper;

@Configuration
@EnableScheduling
public class MessagingConfig {

    @Bean
    TopicExchange learnifyEventsExchange() {
        return ExchangeBuilder.topicExchange(Events.EXCHANGE).durable(true).build();
    }

    @Bean
    DirectExchange learnifyDeadLetterExchange() {
        return ExchangeBuilder.directExchange(Events.DEAD_LETTER_EXCHANGE).durable(true).build();
    }

    @Bean
    Declarables userDeletedSubscription(@Value("${spring.application.name}") String service) {
        return Events.subscription(service + ".user-deleted", Events.USER_DELETED);
    }

    @Bean
    MessageConverter eventMessageConverter(JsonMapper jsonMapper) {
        return new JsonEventMessageConverter(jsonMapper);
    }
}
